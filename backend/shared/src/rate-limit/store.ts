import {uniqBy} from 'lodash'
import {log} from 'shared/monitoring/log'
import {metrics} from 'shared/monitoring/metrics'
import {createRateLimitClient, RATE_LIMIT_POOL_SIZE} from 'shared/supabase/init'

import {type Bucket, countedAddress, upgradeBucket} from './limits'

// The rate limiter's store: the `rate_limits` table, through the `rate_limit_take` function
// (supabase/migrations/20261223191745_rate_limits.sql). One call per check, on a pool of its own.
//
// Nothing here throws. The limiter sits in front of every route, so a store that is slow, down or
// not yet created answers 'unavailable' and the caller decides what that means for its route.

export type LimitMode = 'off' | 'log' | 'enforce'

const parseMode = (name: string): LimitMode => {
  const value = process.env[name]?.trim().toLowerCase()
  if (value === 'off' || value === 'log' || value === 'enforce') return value
  // Unset, or a typo: the limiter is on.
  return 'enforce'
}

/**
 * `RATE_LIMIT_MODE`, for the limits by class and by day:
 * - `enforce` (the default): a call over a limit is refused with a 429;
 * - `log`: it is counted and logged as it would be refused, and let through;
 * - `off`: the store is not asked, and the count in memory applies as it did before the store.
 */
export const rateLimitMode = () => parseMode('RATE_LIMIT_MODE')

/** `PAID_QUOTA_MODE`: the same three, for the paid quotas and their ceilings alone. */
export const paidQuotaMode = () => parseMode('PAID_QUOTA_MODE')

/** How long a check may take before the caller is told the store is unavailable. */
export const STORE_TIMEOUT_MS = 300
export const storeTimeoutMs = () => {
  const override = Number(process.env.RATE_LIMIT_STORE_TIMEOUT_MS)
  return override > 0 ? override : STORE_TIMEOUT_MS
}

/**
 * The same, for a paid call. Longer, since the answer to no answer is a refusal there: the first
 * check of a new instance opens its connection, which alone can take more than 300 ms, and the call
 * it guards takes seconds anyway.
 */
export const PAID_STORE_TIMEOUT_MS = 2000

/**
 * What the pool gives a query, and a connection, before dropping it. Above both timeouts: a caller
 * that has stopped waiting no longer holds anything, and a query left running still takes its token.
 */
const POOL_TIMEOUT_MS = 3000

/**
 * After this many checks in a row with no answer, the store is left alone for `BREAKER_MS`: every
 * check answers 'unavailable' at once, and a store that is struggling is not asked eighty times at
 * once by each instance.
 */
const BREAKER_FAILURES = 3
const BREAKER_MS = 10_000
/**
 * The same when the table or the function does not exist: this API runs against a database the
 * migration has not reached. Asking again cannot help until someone applies it, so the wait is longer
 * and starts at the first failure.
 */
const BREAKER_MISSING_MS = 60_000
/** `undefined_table`, `undefined_function`: Postgres's codes for a missing table and function. */
const MISSING_CODES = ['42P01', '42883']

/**
 * A check that timed out while the pool was opening a connection for it says nothing about the
 * store: the handshake alone can take longer than `STORE_TIMEOUT_MS`, on a new instance or after the
 * pooler closed an idle connection. Such a timeout answers 'unavailable' with the reason
 * 'connecting', which does not count toward the breaker and is not announced. Only this many in a
 * row: a store that never lets a connection open looks the same from here, and must be noticed.
 */
const CONNECTING_GRACE = 6

let failures = 0
let breakerUntil = 0
let connectingTimeouts = 0

/** Whether the pool has to open a connection for the next query: none is free, and it may open one. */
const opensConnection = (db: unknown) => {
  const pool = (db as {$pool?: {idleCount?: number; totalCount?: number}}).$pool
  if (typeof pool?.idleCount !== 'number' || typeof pool.totalCount !== 'number') return false
  return pool.idleCount === 0 && pool.totalCount < RATE_LIMIT_POOL_SIZE
}

/**
 * A refusal is remembered for at most this long. While it is, the key is refused without asking the
 * store, so a flood from one key costs one query and not one per request. Not for the whole wait the
 * store announced: a daily limit raised, or a row deleted by hand to let someone through, should take
 * effect within a minute.
 */
export const REFUSAL_MEMORY_MS = 60_000
const REFUSAL_MEMORY_MAX_KEYS = 10_000

/** By key: until when it is remembered, when the store said it refills, and the bucket's limit. */
const refusals = new Map<string, {rememberUntil: number; refillAt: number}>()

const rememberRefusal = (key: string, retryAfterSeconds: number, now: number) => {
  if (refusals.size >= REFUSAL_MEMORY_MAX_KEYS) {
    for (const [k, v] of refusals) if (v.rememberUntil <= now) refusals.delete(k)
    // Still full of live refusals: a flood from more keys than this remembers. Start over.
    if (refusals.size >= REFUSAL_MEMORY_MAX_KEYS) refusals.clear()
  }
  const wait = retryAfterSeconds * 1000
  refusals.set(key, {rememberUntil: now + Math.min(wait, REFUSAL_MEMORY_MS), refillAt: now + wait})
}

export type TakeResult =
  | {status: 'allowed'}
  /** `remembered`: answered from this process's memory of an earlier refusal. */
  | {status: 'refused'; bucket: Bucket; retryAfterSeconds: number; remembered: boolean}
  /** `connecting`: the check timed out while its connection was being opened (`CONNECTING_GRACE`). */
  | {status: 'unavailable'; reason: 'timeout' | 'error' | 'missing' | 'paused' | 'connecting'}

/**
 * Takes each bucket's cost from it, or nothing from any of them when one is short.
 *
 * `remember: false` neither reads nor writes the memory of refusals: for a caller that waits for the
 * bucket to refill and asks again.
 */
export const takeTokens = async (
  buckets: Bucket[],
  opts: {timeoutMs?: number; remember?: boolean} = {},
): Promise<TakeResult> => {
  const {timeoutMs = storeTimeoutMs(), remember = true} = opts
  const unique = uniqBy(buckets, 'key')
  if (unique.length === 0) return {status: 'allowed'}

  const now = Date.now()
  if (remember) {
    for (const bucket of unique) {
      const refusal = refusals.get(bucket.key)
      if (!refusal) continue
      if (refusal.rememberUntil <= now) {
        refusals.delete(bucket.key)
        continue
      }
      return {
        status: 'refused',
        bucket,
        retryAfterSeconds: Math.max(0, (refusal.refillAt - now) / 1000),
        remembered: true,
      }
    }
  }

  if (now < breakerUntil) return {status: 'unavailable', reason: 'paused'}

  let timer: NodeJS.Timeout | undefined
  try {
    const db = createRateLimitClient(POOL_TIMEOUT_MS)
    const connecting = opensConnection(db)
    const query = db.one<{
      allowed: boolean
      retry_after_seconds: number
      refused_key: string | null
    }>(
      `select allowed, retry_after_seconds, refused_key
       from rate_limit_take($(keys)::text[], $(capacities)::float8[], $(refills)::float8[],
                            $(costs)::float8[])`,
      {
        keys: unique.map((b) => b.key),
        capacities: unique.map((b) => b.capacity),
        refills: unique.map((b) => b.refillPerSecond),
        costs: unique.map((b) => b.cost ?? 1),
      },
    )
    // The query is left to finish when the timer wins. Its error then has nowhere to go.
    query.catch(() => undefined)
    const timeout = new Promise<'timeout'>((resolve) => {
      timer = setTimeout(() => resolve('timeout'), timeoutMs)
    })
    const row = await Promise.race([query, timeout])
    metrics.push('api/rate_limit_ms', Date.now() - now)

    if (row === 'timeout') {
      // The connection goes on opening, and the next check finds it.
      if (connecting && ++connectingTimeouts <= CONNECTING_GRACE) {
        return {status: 'unavailable', reason: 'connecting'}
      }
      return unavailable('timeout')
    }

    failures = 0
    connectingTimeouts = 0
    if (row.allowed) return {status: 'allowed'}

    const bucket = unique.find((b) => b.key === row.refused_key) ?? unique[0]
    if (remember) rememberRefusal(bucket.key, row.retry_after_seconds, Date.now())
    return {
      status: 'refused',
      bucket,
      retryAfterSeconds: row.retry_after_seconds,
      remembered: false,
    }
  } catch (error) {
    const missing = MISSING_CODES.includes((error as {code?: string})?.code ?? '')
    return unavailable(missing ? 'missing' : 'error', error)
  } finally {
    clearTimeout(timer)
  }
}

const unavailable = (reason: 'timeout' | 'error' | 'missing', error?: unknown): TakeResult => {
  failures++
  const now = Date.now()
  if (reason === 'missing') {
    breakerUntil = now + BREAKER_MISSING_MS
    log.warn(
      'Rate limiter: the rate_limits table or the rate_limit_take function is missing. ' +
        'Falling back to the count in memory until the migration is applied.',
    )
  } else if (failures >= BREAKER_FAILURES) {
    breakerUntil = now + BREAKER_MS
    log.warn('Rate limiter: the store does not answer, left alone for a while', {
      reason,
      failures,
      error: error ? String(error) : undefined,
    })
    failures = 0
  }
  return {status: 'unavailable', reason}
}

/**
 * Puts back what `takeTokens` took, for a call that was counted and then never made: a paid call
 * that failed before it reached the provider. Each bucket gets its cost back, up to its capacity,
 * and a refusal remembered for it here is forgotten (another instance forgets its own within
 * `REFUSAL_MEMORY_MS`). Never throws, and gives up like any check when the store does not answer:
 * the caller then keeps the cost, which is the count erring on the careful side.
 */
export const giveBackTokens = async (buckets: Bucket[]) => {
  if (buckets.length === 0) return
  for (const bucket of buckets) refusals.delete(bucket.key)
  // A negative cost is never short, so the function adds it; its next call caps at the capacity.
  await takeTokens(
    buckets.map((bucket) => ({...bucket, cost: -(bucket.cost ?? 1)})),
    {remember: false},
  )
}

/**
 * Opens the pool's connections, at boot, so that the first checks of a new instance do not each pay
 * for a handshake inside their timeout. Never throws: a store that cannot be reached is what the
 * first check will find too.
 */
export const warmRateLimitStore = async () => {
  if (rateLimitMode() === 'off' && paidQuotaMode() === 'off') return
  try {
    const db = createRateLimitClient(POOL_TIMEOUT_MS)
    // At once, so that each takes a connection of its own.
    await Promise.all(Array.from({length: RATE_LIMIT_POOL_SIZE}, () => db.one('select 1 as ok')))
  } catch (error) {
    log.warn('Rate limiter: could not open its connections at boot', {error: String(error)})
  }
}

/**
 * Whether one more WebSocket upgrade from this address group may go ahead: the count of upgrades a
 * minute, shared by all instances. The count of open connections stays in the memory of each
 * instance (websockets/server.ts), where the connections are.
 *
 * True whenever the store cannot say, and in `log` mode: a member's live updates do not hang on it.
 */
export const allowUpgrade = async (address: string) => {
  const mode = rateLimitMode()
  const counted = countedAddress(address)
  if (mode === 'off' || !counted) return true
  const taken = await takeTokens([upgradeBucket(counted)])
  if (taken.status === 'allowed') return true
  if (taken.status === 'unavailable') {
    metrics.inc('api/rate_limit_fallback', {class: 'ws'})
    return true
  }
  metrics.inc('api/rate_limited', {class: 'ws'})
  if (!taken.remembered) log.info('Rate limit: refused', {class: 'ws', by: 'address', mode})
  return mode === 'log'
}

/**
 * The daily deletion: buckets nobody has taken from for two days. Every bucket refills in a day at
 * most, so a row that old is a full bucket, which is also what a missing row is. It is how the IP
 * addresses in the keys leave the table. Run by the daily search-alert job, on the main pool.
 */
export const purgeRateLimits = async (pg: {
  one: <T>(query: string, values?: unknown) => Promise<T>
}) => {
  const {count} = await pg.one<{count: number}>(
    `with deleted as (
       delete from rate_limits
       where updated_at < now() - interval '2 days'
       returning 1)
     select count(*)::int as count from deleted`,
  )
  if (count) log.info('Rate limiter: old buckets deleted', {count})
  return count
}

/** For tests: forgets the refusals, and that the store did not answer. */
export const resetRateLimitMemory = () => {
  refusals.clear()
  failures = 0
  breakerUntil = 0
  connectingTimeouts = 0
}
