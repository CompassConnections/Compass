import {timingSafeEqual} from 'node:crypto'

import {API, type APIPath} from 'common/api/schema'
import {APIErrors} from 'common/api/utils'
import {sendDiscordMessage} from 'common/discord/core'
import {IS_LOCAL} from 'common/hosting/constants'
import {WEB_SERVER_KEY_HEADER} from 'common/rate-limit'
import {HOUR_MS} from 'common/util/time'
import {type NextFunction, type Request, type Response} from 'express'
import {getIp} from 'shared/analytics'
import {log} from 'shared/monitoring/log'
import {metrics} from 'shared/monitoring/metrics'
import {
  bucketsFor,
  countedAddress,
  type PaidQuotaName,
  rateLimitClassOf,
  ROUTE_QUOTAS,
} from 'shared/rate-limit/limits'
import {assertQuota, giveBackQuota, type QuotaCaller} from 'shared/rate-limit/quotas'
import {rateLimitMode, storePaused, type TakeResult, takeTokens} from 'shared/rate-limit/store'
import {createSupabaseDirectClient} from 'shared/supabase/init'

import {
  type AuthedUser,
  checkRateLimit as checkRateLimitInMemory,
  lookupUser,
  parseCredentials,
} from './endpoint'
import {type ApiRequestContext} from './report-error'

// The rate limiter in front of every route (docs/rate-limiting.md). The counts are kept in Postgres
// and shared by all instances (shared/rate-limit); the count in memory that came before it
// (`checkRateLimit` in ./endpoint) is what applies whenever the shared one cannot be asked.

/**
 * What the limiter counts an address by: the address itself for IPv4, the /64 for IPv6, nothing for
 * loopback. The address is the rightmost X-Forwarded-For entry, the one Google's front end appends
 * (`getIp`).
 */
export const requestAddress = (req: Request) => countedAddress(getIp(req) ?? '')

/** Who a paid quota counts: the account when signed in, and the address. */
export const quotaCaller = (auth: AuthedUser | undefined, req: Request): QuotaCaller => ({
  uid: auth?.uid,
  address: requestAddress(req),
})

/**
 * Whether the call comes from the web server rendering a page: it carries `WEB_SERVER_KEY`, a secret
 * the web server and this API both hold, in `WEB_SERVER_KEY_HEADER`. Such a call is counted in the
 * server's own bucket (`WEB_SERVER_LIMIT`) and not by the Vercel address it left from. With no key
 * set on this API, nothing is a web server call and all of them are counted by address.
 */
export const isWebServerCall = (req: Request) => {
  // Trimmed: a secret stored with the newline of `echo` would never match, and nothing would say so.
  const key = process.env.WEB_SERVER_KEY?.trim()
  const sent = req.headers[WEB_SERVER_KEY_HEADER]
  if (!key || typeof sent !== 'string') return false
  const [a, b] = [Buffer.from(sent), Buffer.from(key)]
  return a.length === b.length && timingSafeEqual(a, b)
}

/** The routes that read one member by id, and the prop that holds the id. */
const RECORD_BY_ID: Partial<Record<APIPath, string>> = {
  'user/by-id/:id': 'id',
  'get-profile-answers': 'userId',
}
/** The routes that read one member by username. */
const RECORD_BY_USERNAME: APIPath[] = ['get-profile', 'get-user-and-profile']

const USERNAME_MEMORY_MS = 10 * 60 * 1000
const USERNAME_MEMORY_MAX = 5000
/** The caller's own username, by account. Null for an account with no `users` row. */
const usernames = new Map<string, {username: string | null; until: number}>()

const usernameOf = async (uid: string) => {
  const now = Date.now()
  const known = usernames.get(uid)
  if (known && known.until > now) return known.username
  const row = await createSupabaseDirectClient().oneOrNone<{username: string}>(
    'select username from users where id = $(uid)',
    {uid},
  )
  if (usernames.size >= USERNAME_MEMORY_MAX) usernames.clear()
  usernames.set(uid, {username: row?.username ?? null, until: now + USERNAME_MEMORY_MS})
  return row?.username ?? null
}

/**
 * Whether a call to a `directory` route reads the caller's own record: their own id, or their own
 * username. The username is read from the database once per account and kept ten minutes, and only
 * when a call has been refused (`check`), so a call that passes costs nothing more. False when it
 * cannot be read: the call then stays refused.
 */
export const readsOwnRecord = async (name: APIPath, req: Request, user: AuthedUser | undefined) => {
  if (!user) return false
  const idProp = RECORD_BY_ID[name]
  if (idProp) return (req.params?.[idProp] ?? req.query?.[idProp]) === user.uid
  if (!RECORD_BY_USERNAME.includes(name)) return false
  const asked = req.query?.username
  if (typeof asked !== 'string' || !asked) return false
  try {
    const own = await usernameOf(user.uid)
    return !!own && own.toLowerCase() === asked.toLowerCase()
  } catch (error) {
    log.warn("Rate limiter: could not read the caller's username", {error: String(error)})
    return false
  }
}

/** For tests. */
export const resetOwnRecordMemory = () => usernames.clear()

/**
 * The quotas a failed request gives back (`giveBackUnspentQuota`). Voice transcription, which the
 * member retries when the provider is down. The city search, whose provider bills nothing.
 * Not the assistant: its count is the stored questions (ask-help.ts).
 */
const GIVEN_BACK_ON_FAILURE: PaidQuotaName[] = ['transcribe', 'geodb']

/**
 * The provider has answered this request's paid call: from here its place in the quota is spent,
 * whatever the handler does next. Called by the handler, with the request it was given.
 */
export const keepQuota = (req: Request | undefined) => {
  const context = req?.res?.locals as ApiRequestContext | undefined
  if (context) context.quotaToGiveBack = undefined
}

/**
 * Gives back the paid quota of a request that failed before the provider answered. Awaited by the
 * error handler before it answers: the prod API has no CPU once a response is sent. Never throws.
 */
export const giveBackUnspentQuota = async (res: Response) => {
  const context = res.locals as ApiRequestContext
  const taken = context.quotaToGiveBack
  if (!taken?.length) return
  context.quotaToGiveBack = undefined
  try {
    await giveBackQuota(taken)
  } catch (error) {
    log.warn('Paid quota: could not be given back', {error: String(error)})
  }
}

let lastFallbackPost = 0
/** For tests: forgets that the store's silence was posted. */
export const resetFallbackPost = () => (lastFallbackPost = 0)

/**
 * The store gave no answer. Counted, and posted to Discord once an hour at most by each instance
 * when the store is being left alone: three checks in a row failed, or it is not there. The "once"
 * is kept in memory, since the store is what is not answering.
 *
 * One check with no answer is not news. On 2026-12-24 a single slow check out of four thousand
 * requests posted that the store did not answer, while every check around it was answered. The
 * store logs each one with what it waited for (`Rate limiter: a check got no answer in time`).
 */
const noteFallback = async (cls: string, reason: string) => {
  metrics.inc('api/rate_limit_fallback', {class: cls})
  if (!storePaused()) return
  const now = Date.now()
  if (now - lastFallbackPost < HOUR_MS) return
  lastFallbackPost = now
  log.warn('Rate limiter: the store is left alone, counting in memory', {reason})
  // A developer's machine against a database the migration has not reached is not news.
  if (IS_LOCAL) return
  await sendDiscordMessage(
    `Rate limiter: the store does not answer (${reason}), three checks in a row or more. This ` +
      `instance is limiting by its own count in memory, as before the shared limiter, and paid ` +
      `calls are refused. See docs/rate-limiting.md.`,
    'health',
  )
}

const refuse = (res: Response, refused: Extract<TakeResult, {status: 'refused'}>) => {
  // The headers the limiter in memory has always set, which is what an installed app knows.
  const seconds = String(Math.max(1, Math.ceil(refused.retryAfterSeconds)))
  res.setHeader('X-RateLimit-Limit', String(refused.bucket.capacity))
  res.setHeader('X-RateLimit-Remaining', '0')
  res.setHeader('X-RateLimit-Reset', seconds)
  res.setHeader('Retry-After', seconds)
  return APIErrors.rateLimitExceeded('Too Many Requests: rate limit exceeded.')
}

/**
 * The limiter of one route, as an Express middleware. It goes before `express.json`, so a refused
 * request is refused before its body (up to 20 MB of audio) is read, and after the CORS headers, so
 * a browser can read the refusal.
 *
 * It verifies the credentials, once: `typedEndpoint` reads what it found from `res.locals`.
 *
 * What a failure of the limiter itself does, by design: nothing a member can see, on every route
 * but the paid ones. The store being slow, down or missing lets the call through under the count in
 * memory, and an error in this function that is not a refusal is logged and lets the call through.
 */
export const rateLimit = (name: APIPath) => {
  const cls = rateLimitClassOf(name)
  const route = API[name] as {authed: boolean; rateLimited?: boolean}
  const quota = ROUTE_QUOTAS[name]

  return async (req: Request, res: Response, next: NextFunction) => {
    if (cls === 'none') return next()

    const context = res.locals as ApiRequestContext
    let user: AuthedUser | undefined
    let authError: unknown
    try {
      user = await lookupUser(await parseCredentials(req))
    } catch (error) {
      authError = error
    }
    context.apiAuth = {user, error: authError}

    let refusal: unknown
    try {
      refusal = await check(name, cls, route.rateLimited ?? false, req, res, user)
    } catch (error) {
      // Not a refusal: the limiter broke. Never a 500 for the caller.
      log.error('Rate limiter: unexpected error, the call is let through', {
        endpoint: name,
        error: String(error),
      })
    }
    if (refusal) return next(refusal)

    // A route that needs an account and has none answers 401 here, before the body is read.
    if (route.authed && !user) return next(authError)

    if (quota) {
      try {
        const taken = await assertQuota(quota, quotaCaller(user, req))
        if (GIVEN_BACK_ON_FAILURE.includes(quota)) context.quotaToGiveBack = taken
      } catch (error) {
        const seconds = (error as {details?: {retryAfterSeconds?: number}}).details
          ?.retryAfterSeconds
        if (seconds) res.setHeader('Retry-After', String(Math.max(1, Math.ceil(seconds))))
        return next(error)
      }
    }
    next()
  }
}

/** The error to answer with, or undefined when the call may go on. */
const check = async (
  name: APIPath,
  cls: string,
  countedInMemory: boolean,
  req: Request,
  res: Response,
  user: AuthedUser | undefined,
) => {
  // The count in memory, on the routes that had it (`rateLimited: true`). It throws its own 429.
  const inMemory = () => {
    if (!countedInMemory) return undefined
    try {
      checkRateLimitInMemory(name, req, res, user)
    } catch (error) {
      return error
    }
    return undefined
  }

  const mode = rateLimitMode()
  if (mode === 'off') return inMemory()

  const address = requestAddress(req)
  // `lease`: this instance takes tokens ahead and answers most calls from the ones it holds.
  let taken = await takeTokens(
    bucketsFor(name, user?.uid, address, {webServer: !user && isWebServerCall(req)}),
    {lease: true},
  )
  // A member out of `directory` calls still reads their own account and profile, which the app does
  // through those routes on every page load: counted as a `read` instead.
  if (
    taken.status === 'refused' &&
    cls === 'directory' &&
    (await readsOwnRecord(name, req, user))
  ) {
    taken = await takeTokens(bucketsFor(name, user?.uid, address, {ownRecord: true}), {lease: true})
  }
  if (taken.status === 'allowed') return mode === 'log' ? inMemory() : undefined

  if (taken.status === 'unavailable') {
    await noteFallback(cls, taken.reason)
    return inMemory()
  }

  metrics.inc('api/rate_limited', {class: cls})
  // Not once per refused call of a flood: only when the store was asked.
  if (!taken.remembered) {
    log.info('Rate limit: refused', {
      endpoint: name,
      class: cls,
      // 'u' the account ran out, 'a' the address did, 's' the web server's bucket. Never the key
      // itself, which holds them.
      by: taken.bucket.key.startsWith('u:')
        ? 'account'
        : taken.bucket.key.startsWith('s:')
          ? 'web server'
          : 'address',
      limit: taken.bucket.key.includes(':day:') ? 'day' : 'minute',
      mode,
    })
  }
  // In `log` mode the shared limiter refuses nothing, and the count in memory still applies.
  return mode === 'log' ? inMemory() : refuse(res, taken)
}
