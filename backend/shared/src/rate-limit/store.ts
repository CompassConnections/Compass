import {sortBy, uniq, uniqBy} from 'lodash'
import {log} from 'shared/monitoring/log'
import {metrics} from 'shared/monitoring/metrics'
import {createRateLimitClient, RATE_LIMIT_POOL_SIZE} from 'shared/supabase/init'

import {type Bucket, countedAddress, LEASE_SHARE, leaseWant, upgradeBucket} from './limits'

// The rate limiter's store: the `rate_limits` table, through the `rate_limit_take` function
// (supabase/migrations/20261223191745_rate_limits.sql) and, for the limits asked on every request,
// `rate_limit_lease` (20261224164106_rate_limit_lease.sql), which lets an instance take several
// tokens in one question and answer the next calls from its memory. On a pool of its own.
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
 * A check that timed out while the pool was opening a connection says nothing about the store: the
 * handshake alone can take longer than `STORE_TIMEOUT_MS`, on a new instance or after the pooler
 * closed an idle connection. That is the check the connection is opened for, and any check waiting
 * for a free connection behind it. Such a timeout answers 'unavailable' with the reason
 * 'connecting', which does not count toward the breaker and is not announced. Only this many in a
 * row: a store that never lets a connection open looks the same from here, and must be noticed.
 */
const CONNECTING_GRACE = 2 * RATE_LIMIT_POOL_SIZE

let failures = 0
let breakerUntil = 0
let connectingTimeouts = 0
/** Checks whose connection is being opened right now. */
let opening = 0

/** Whether the store is being left alone: three checks in a row failed, or it is not there. */
export const storePaused = () => Date.now() < breakerUntil

type PoolCounts = {total: number; idle: number; waiting: number}
const poolCounts = (db: unknown): PoolCounts | undefined => {
  const pool = (db as {$pool?: {idleCount?: number; totalCount?: number; waitingCount?: number}})
    .$pool
  if (typeof pool?.idleCount !== 'number' || typeof pool.totalCount !== 'number') return undefined
  return {total: pool.totalCount, idle: pool.idleCount, waiting: pool.waitingCount ?? 0}
}

/** Whether the pool has to open a connection for the next query: none is free, and it may open one. */
const opensConnection = (counts: PoolCounts | undefined) =>
  !!counts && counts.idle === 0 && counts.total < RATE_LIMIT_POOL_SIZE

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

// The tokens this instance took ahead (limits.ts, `leaseWant`), by key. They were taken from the
// store, so handing one out needs no question to it. They do not refill here and are not given back:
// an instance that stops takes what it held with it, which the bounds of `leaseWant` keep small.
const HELD_MAX_KEYS = 20_000
const held = new Map<string, number>()

const holding = (key: string) => held.get(key) ?? 0
const hold = (key: string, tokens: number) => {
  // Deleted first, so that the map stays in the order of the last change: the oldest goes first.
  held.delete(key)
  if (tokens <= 0) return
  if (held.size >= HELD_MAX_KEYS) held.delete(held.keys().next().value as string)
  held.set(key, tokens)
}

/** By key: the question this instance is asking the store right now for tokens ahead of that key. */
const asking = new Map<string, Promise<TakeResult>>()
/** How many times a check waits for another call's question before asking its own. */
const MAX_WAITS = 2

/** Set when `rate_limit_lease` is not in the database: every check then asks `rate_limit_take`. */
let leaseMissing = false

// What the limiter did in the last minute, in one log line: the only place its numbers can be read
// on Cloud Run, where the metrics below are not exported (monitoring/metric-writer.ts). Written by
// the first check after the minute has passed, and not by a timer: an instance with no request to
// answer has no CPU.
const SUMMARY_MS = 60_000
const SUMMARY_MAX_SAMPLES = 2000
const newSummary = () => ({
  since: Date.now(),
  checks: 0,
  /** Answered from the tokens held here. */
  fromMemory: 0,
  /** The same, after waiting for the question another call was asking. */
  afterWaiting: 0,
  /** Questions to the store, and how long each took. */
  asked: 0,
  ms: [] as number[],
  slowestMs: 0,
  refused: 0,
  remembered: 0,
  timeouts: 0,
  connecting: 0,
  errors: 0,
  paused: 0,
  /** The most checks seen waiting for a free connection. */
  mostWaiting: 0,
})
let summary = newSummary()

const noteCheck = () => {
  const now = Date.now()
  if (now - summary.since >= SUMMARY_MS && summary.checks > 0) {
    const {since, ms, ...counts} = summary
    const sorted = sortBy(ms)
    log.info('Rate limiter: the last minute', {
      seconds: Math.round((now - since) / 1000),
      ...counts,
      medianMs: sorted[Math.floor(sorted.length / 2)],
      p99Ms: sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.99))],
      keysHeld: held.size,
    })
    summary = newSummary()
  }
  summary.checks++
}

const noteAsked = (ms: number, counts: PoolCounts | undefined) => {
  summary.asked++
  if (summary.ms.length < SUMMARY_MAX_SAMPLES) summary.ms.push(ms)
  summary.slowestMs = Math.max(summary.slowestMs, ms)
  summary.mostWaiting = Math.max(summary.mostWaiting, counts?.waiting ?? 0)
  metrics.push('api/rate_limit_ms', ms)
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
 *
 * `lease: true` lets this instance take tokens ahead and answer from the ones it holds (limits.ts,
 * `leaseWant`): for the limits by class, asked on every request. Without it the store is asked for
 * the exact cost every time: the paid quotas, where a token is money.
 */
export const takeTokens = async (
  buckets: Bucket[],
  opts: {timeoutMs?: number; remember?: boolean; lease?: boolean} = {},
): Promise<TakeResult> => {
  const {timeoutMs = storeTimeoutMs(), remember = true, lease = false} = opts
  const unique = uniqBy(buckets, 'key')
  if (unique.length === 0) return {status: 'allowed'}
  noteCheck()
  const begun = Date.now()

  for (let waits = 0; ; waits++) {
    const now = Date.now()
    // It waited for another call's question as long as it may wait for its own. Like a timeout for
    // the caller, and no word about the store: the store did answer, to the other call.
    if (waits > 0 && now - begun >= timeoutMs) {
      summary.timeouts++
      return {status: 'unavailable', reason: 'timeout'}
    }
    // The buckets this instance holds enough of, and the ones the store has to be asked about.
    const ahead = lease && !leaseMissing
    const covered: Bucket[] = []
    const wanted: Wanted[] = []
    for (const bucket of unique) {
      const cost = bucket.cost ?? 1
      const want = ahead ? leaseWant(bucket) : cost
      if (want > cost && holding(bucket.key) >= cost) covered.push(bucket)
      else wanted.push({bucket, want})
    }

    if (wanted.length === 0) {
      for (const bucket of covered) hold(bucket.key, holding(bucket.key) - (bucket.cost ?? 1))
      if (waits) summary.afterWaiting++
      else summary.fromMemory++
      return {status: 'allowed'}
    }

    // Only the buckets the store would be asked about: a token held here was taken before the
    // refusal, and is good whatever the store said since.
    if (remember) {
      for (const {bucket} of wanted) {
        const refusal = refusals.get(bucket.key)
        if (!refusal) continue
        if (refusal.rememberUntil <= now) {
          refusals.delete(bucket.key)
          continue
        }
        summary.remembered++
        return {
          status: 'refused',
          bucket,
          retryAfterSeconds: Math.max(0, (refusal.refillAt - now) / 1000),
          remembered: true,
        }
      }
    }

    // Another call of this instance is asking for tokens ahead of one of these buckets: a page load
    // sends a dozen calls at once. Its answer holds tokens for this call too, so wait for it and do
    // not ask the same thing beside it.
    const others = uniq(
      wanted.flatMap(({bucket, want}) =>
        want > (bucket.cost ?? 1) ? (asking.get(bucket.key) ?? []) : [],
      ),
    )
    if (others.length > 0 && waits < MAX_WAITS) {
      const answers = await Promise.all(others)
      // The store did not answer that call: it would not answer this one either.
      const unanswered = answers.find((answer) => answer.status === 'unavailable')
      if (unanswered) return unanswered
      continue
    }

    if (now < breakerUntil) {
      summary.paused++
      return {status: 'unavailable', reason: 'paused'}
    }

    // Taken from what is held before the store is asked, so that two calls cannot both count on the
    // same token while they wait. Put back if the store does not let the call through.
    for (const bucket of covered) hold(bucket.key, holding(bucket.key) - (bucket.cost ?? 1))
    const question = askStore(wanted, timeoutMs, remember)
    const aheadOf = wanted.filter(({bucket, want}) => want > (bucket.cost ?? 1))
    for (const {bucket} of aheadOf) asking.set(bucket.key, question)
    const answer = await question
    for (const {bucket} of aheadOf) {
      if (asking.get(bucket.key) === question) asking.delete(bucket.key)
    }
    if (answer.status !== 'allowed') {
      for (const bucket of covered) hold(bucket.key, holding(bucket.key) + (bucket.cost ?? 1))
    }
    return answer
  }
}

/** A bucket the store is asked about, and how many of its tokens: the cost, or more to hold. */
type Wanted = {bucket: Bucket; want: number}

type StoreRow = {
  allowed: boolean
  retry_after_seconds: number
  refused_key: string | null
  granted?: number[] | null
}

/** Keeps what the store gave beyond the cost of the call that asked. */
const holdGranted = (wanted: Wanted[], row: StoreRow) => {
  wanted.forEach(({bucket, want}, i) => {
    const cost = bucket.cost ?? 1
    const granted = row.granted?.[i] ?? cost
    if (want > cost && granted > cost) hold(bucket.key, holding(bucket.key) + granted - cost)
  })
}

/** One question to the store. Never throws. */
const askStore = async (
  wanted: Wanted[],
  timeoutMs: number,
  remember: boolean,
): Promise<TakeResult> => {
  const ahead = wanted.some(({bucket, want}) => want > (bucket.cost ?? 1))
  const started = Date.now()
  let timer: NodeJS.Timeout | undefined
  let counts: PoolCounts | undefined
  // When the question got its connection. Still undefined at the timeout: it never got one.
  let connectedAt: number | undefined
  // Whether `opening` still counts this question.
  let opens = false
  const opened = () => {
    if (opens) opening--
    opens = false
  }
  // What a log line says about this question. Never the keys: they hold account ids and addresses.
  const details = () => ({
    ms: Date.now() - started,
    connectionMs: connectedAt === undefined ? undefined : connectedAt - started,
    pool: counts,
    opening: opening > 0,
    buckets: wanted.length,
    ahead,
  })

  try {
    const db = createRateLimitClient(POOL_TIMEOUT_MS)
    counts = poolCounts(db)
    opens = opensConnection(counts)
    if (opens) opening++
    const values = {
      keys: wanted.map(({bucket}) => bucket.key),
      capacities: wanted.map(({bucket}) => bucket.capacity),
      refills: wanted.map(({bucket}) => bucket.refillPerSecond),
      costs: wanted.map(({bucket}) => bucket.cost ?? 1),
      wants: wanted.map(({want}) => want),
      share: LEASE_SHARE,
    }
    // A task and not a bare query, to know when the connection was there: a check that waits is
    // waiting for a connection or for the store, and only the second is the store's doing.
    const query = db.task((t) => {
      connectedAt = Date.now()
      opened()
      return t.one<StoreRow>(
        ahead
          ? `select allowed, retry_after_seconds, refused_key, granted
             from rate_limit_lease($(keys)::text[], $(capacities)::float8[], $(refills)::float8[],
                                   $(costs)::float8[], $(wants)::float8[], $(share)::float8)`
          : `select allowed, retry_after_seconds, refused_key
             from rate_limit_take($(keys)::text[], $(capacities)::float8[], $(refills)::float8[],
                                  $(costs)::float8[])`,
        values,
      )
    })
    // The query is left to finish when the timer wins. Its error then has nowhere to go.
    query.catch(() => undefined).then(opened)
    const timeout = new Promise<'timeout'>((resolve) => {
      timer = setTimeout(() => resolve('timeout'), timeoutMs)
    })
    const row = await Promise.race([query, timeout])
    noteAsked(Date.now() - started, counts)

    if (row === 'timeout') {
      // The connection goes on opening, and the next check finds it.
      const connecting =
        connectedAt === undefined &&
        (opens || opening > 0) &&
        ++connectingTimeouts <= CONNECTING_GRACE
      if (connecting) summary.connecting++
      else summary.timeouts++
      const reason = connecting ? 'connecting' : 'timeout'
      const said = {reason, ...details()}
      if (connecting) log.info('Rate limiter: a check got no answer in time', said)
      else log.warn('Rate limiter: a check got no answer in time', said)
      // The question is still on its way, and takes its tokens if it arrives. Then they are held
      // here, less the cost of the call that went through without them.
      query.then(
        (late) => {
          if (late.allowed) holdGranted(wanted, late)
          log.info('Rate limiter: the answer came late', {reason, ms: Date.now() - started})
        },
        (error) =>
          log.info('Rate limiter: the answer never came', {
            reason,
            ms: Date.now() - started,
            error: String(error),
          }),
      )
      return connecting ? {status: 'unavailable', reason: 'connecting'} : unavailable('timeout')
    }

    failures = 0
    connectingTimeouts = 0
    if (row.allowed) {
      holdGranted(wanted, row)
      return {status: 'allowed'}
    }

    summary.refused++
    const bucket = wanted.find(({bucket}) => bucket.key === row.refused_key)?.bucket
    const refused = bucket ?? wanted[0].bucket
    if (remember) rememberRefusal(refused.key, row.retry_after_seconds, Date.now())
    return {
      status: 'refused',
      bucket: refused,
      retryAfterSeconds: row.retry_after_seconds,
      remembered: false,
    }
  } catch (error) {
    opened()
    const code = (error as {code?: string})?.code ?? ''
    // The database has `rate_limit_take` and not yet `rate_limit_lease`: the migration that adds it
    // has not reached it. Asked the way that works, and no tokens are taken ahead from here on.
    if (ahead && code === '42883' && !leaseMissing) {
      leaseMissing = true
      log.warn(
        'Rate limiter: the rate_limit_lease function is missing. Every check asks the store ' +
          'until the migration is applied and this instance restarts.',
      )
      return askStore(
        wanted.map(({bucket}) => ({bucket, want: bucket.cost ?? 1})),
        timeoutMs,
        remember,
      )
    }
    summary.errors++
    const missing = MISSING_CODES.includes(code)
    if (!missing) {
      log.warn('Rate limiter: a check failed', {...details(), error: String(error)})
    }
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

/** For tests: forgets the refusals, the tokens held, and that the store did not answer. */
export const resetRateLimitMemory = () => {
  refusals.clear()
  held.clear()
  asking.clear()
  leaseMissing = false
  summary = newSummary()
  failures = 0
  breakerUntil = 0
  connectingTimeouts = 0
  opening = 0
}
