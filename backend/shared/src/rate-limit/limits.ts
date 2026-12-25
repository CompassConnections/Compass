import {API, type APIPath, type RateLimitClass} from 'common/api/schema'
import {addressGroup} from 'shared/websockets/limits'

// Every number of the rate limiter. How they were chosen, and what to do when one is hit, is in
// docs/rate-limiting.md. A number changed here applies from the next call: the store keeps tokens,
// not limits.

/**
 * A bucket: up to `capacity` tokens, refilled at `refillPerSecond`. A call takes `cost` (one unless
 * said otherwise) and is refused when the bucket holds less.
 */
export type Bucket = {key: string; capacity: number; refillPerSecond: number; cost?: number}

const perMinute = (n: number) => n / 60
const DAY_SECONDS = 24 * 60 * 60

/** A bucket that holds `n` and takes a day to fill from empty. */
export const dailyBucket = (key: string, n: number): Bucket => ({
  key,
  capacity: n,
  refillPerSecond: n / DAY_SECONDS,
})

/**
 * What one account may do in each class of route: `burst` calls at once, then `perMinute`.
 *
 * - `read`: one's own data, and the polls of an import (one a second).
 * - `directory`: other members' profiles. Also counted by day (`DIRECTORY_PER_DAY`).
 * - `write`: changes to one's own data.
 * - `reach`: what lands in front of another member.
 * - `paid`: the routes that spend money on every call.
 * - `signup`: creating the profile.
 * - `public`: any call made signed out, counted by address.
 */
export const CLASS_LIMITS: Record<
  Exclude<RateLimitClass, 'none'>,
  {burst: number; perMinute: number}
> = {
  // Doubled on 2026-12-25 from 60 then 120: a page change of the web made about 37 calls, and a member
  // opening profiles at a normal pace was refused. The web now makes 7, but an installed app keeps
  // the code it has until it is updated.
  read: {burst: 120, perMinute: 240},
  directory: {burst: 30, perMinute: 60},
  write: {burst: 30, perMinute: 60},
  reach: {burst: 10, perMinute: 20},
  paid: {burst: 5, perMinute: 10},
  signup: {burst: 5, perMinute: 10},
  public: {burst: 60, perMinute: 60},
}

/**
 * A signed-in call is also counted by address, at this many times the account's limit: several
 * members can share a household or an office, and one person with fifty accounts should not get
 * fifty times the limit.
 */
export const ADDRESS_FACTOR = 5

/** Calls a day to the `directory` routes, per account. One `get-profiles` call returns 20 cards. */
export const DIRECTORY_PER_DAY = 1500

/**
 * Limits by day on single routes, beside the class's limit by minute. `per` says what is counted:
 * the account, or the address.
 *
 * A bucket and not a count of rows, even where a table has them: a block followed by an unblock
 * deletes its row, so a count of `user_blocks` forgets it.
 */
export const DAILY_ROUTE_LIMITS: Partial<
  Record<APIPath, {name: string; per: 'account' | 'address'; perDay: number}>
> = {
  'create-private-user-message': {name: 'messages', per: 'account', perDay: 1000},
  'user/by-id/:id/block': {name: 'blocks', per: 'account', perDay: 50},
  report: {name: 'reports', per: 'account', perDay: 10},
  'report-forum-post': {name: 'reports', per: 'account', perDay: 10},
  // New profiles from one address. A sign-up that fails validation counts too.
  'create-user-and-profile': {name: 'signups', per: 'address', perDay: 10},
  contact: {name: 'contact', per: 'address', perDay: 5},
  // Each call can spend one lookup of the address checker.
  'get-private-user-admin': {name: 'admin-lookups', per: 'account', perDay: 200},
}

/**
 * What the limiter counts an address by: `addressGroup` of it (the address for IPv4, the /64 for
 * IPv6), or nothing for a loopback address.
 *
 * Loopback is a caller on the same machine: a developer's browser, the E2E suite, an integration
 * test. Behind Cloud Run the address is never one: Google's front end puts the client's in
 * X-Forwarded-For. Counting it would give everything on a developer's machine one shared bucket of
 * signed-out calls, and a test suite uses that up in a second. Accounts are still counted there.
 */
export const countedAddress = (address: string) => {
  const group = addressGroup(address)
  return group.startsWith('127.') || group === '0:0:0:0::/64' ? '' : group
}

/**
 * The calls the web server makes while it renders a page (`getStaticProps` and the like), which it
 * signs with `WEB_SERVER_KEY`. They are signed out and all leave from a handful of Vercel addresses,
 * so counted by address they would share one visitor's 60 a minute between every page being
 * rendered. One bucket for all of them, at ten times a visitor's: enough for a crawler walking the
 * profiles, and still a limit. A guess like the others, to correct from the logs.
 */
export const WEB_SERVER_LIMIT = {burst: 600, perMinute: 600}

/** WebSocket upgrade requests a minute from one address, across all instances. */
export const WS_UPGRADES_PER_MINUTE = 30

/**
 * The class of a route. Named on its schema entry (`rateLimit`), or else worked out from it: signed
 * out is `public`, a signed-in GET is `read`, any other signed-in call is `write`. So a new route is
 * limited without anyone thinking of it.
 */
export const rateLimitClassOf = (name: APIPath): RateLimitClass => {
  const route = API[name] as {method: string; authed: boolean; rateLimit?: RateLimitClass}
  if (route.rateLimit) return route.rateLimit
  if (!route.authed) return 'public'
  return route.method === 'GET' ? 'read' : 'write'
}

/** An IP address may hold a colon, a key's parts are split by one: the address goes last. */
const accountKey = (uid: string, name: string) => `u:${name}:${uid}`
const addressKey = (address: string, name: string) => `a:${name}:${address}`

const classBucket = (key: string, cls: Exclude<RateLimitClass, 'none'>, factor = 1): Bucket => ({
  key,
  capacity: CLASS_LIMITS[cls].burst * factor,
  refillPerSecond: perMinute(CLASS_LIMITS[cls].perMinute) * factor,
})

/**
 * The buckets one call to `name` takes from. `uid` is the account when the caller is signed in and
 * the token held; `address` is `countedAddress(clientAddress)`, empty when it is not counted.
 *
 * - Signed in: the account's bucket for the class, and the address's at `ADDRESS_FACTOR` times it.
 * - Signed out, or a token that did not verify: the address's `public` bucket, whatever the class,
 *   so a flood of bad tokens is counted like any other signed-out flood.
 * - The limits by day, where the route or its class has one.
 *
 * `ownRecord`: a `directory` call that reads the caller's own record. It is counted as a `read`,
 * with no limit of the day: the app reads the member's own account and profile through those routes
 * on every page load, and a member who has paged through the directory all day must still be able
 * to open the app.
 *
 * `webServer`: a signed-out call the web server signed (`WEB_SERVER_LIMIT`), counted in the server's
 * one bucket and not by address.
 */
export const bucketsFor = (
  name: APIPath,
  uid: string | undefined,
  address: string,
  opts: {ownRecord?: boolean; webServer?: boolean} = {},
): Bucket[] => {
  const routeClass = rateLimitClassOf(name)
  if (routeClass === 'none') return []
  const cls = routeClass === 'directory' && opts.ownRecord && uid ? 'read' : routeClass

  const buckets: Bucket[] = []
  if (!uid && opts.webServer) {
    return [
      {
        key: 's:web',
        capacity: WEB_SERVER_LIMIT.burst,
        refillPerSecond: perMinute(WEB_SERVER_LIMIT.perMinute),
      },
    ]
  }
  if (uid) {
    buckets.push(classBucket(accountKey(uid, cls), cls))
    if (address) buckets.push(classBucket(addressKey(address, cls), cls, ADDRESS_FACTOR))
    if (cls === 'directory') {
      buckets.push(dailyBucket(accountKey(uid, 'directory:day'), DIRECTORY_PER_DAY))
    }
  } else if (address) {
    buckets.push(classBucket(addressKey(address, 'public'), 'public'))
  }

  const daily = DAILY_ROUTE_LIMITS[name]
  if (daily?.per === 'account' && uid) {
    buckets.push(dailyBucket(accountKey(uid, `${daily.name}:day`), daily.perDay))
  }
  if (daily?.per === 'address' && address) {
    buckets.push(dailyBucket(addressKey(address, `${daily.name}:day`), daily.perDay))
  }
  return buckets
}

/**
 * Tokens an instance takes ahead of the calls that will use them (store.ts, `rate_limit_lease`).
 *
 * One question to the store is a round trip to the database, about 30 ms on production, and a page
 * load sends a dozen calls at once. So an instance asks for several tokens of a bucket in one
 * question and answers the next calls from its memory. Every token it hands out was taken from the
 * store first, so the count stays shared and the rate is exact. What moves is the burst: an instance
 * can hold tokens while the bucket refills, so a caller spread over several instances can go past a
 * bucket's capacity by what each of them holds.
 *
 * `leaseWant` is the most an instance asks for at once: a fifth of the bucket, what the bucket
 * refills in five minutes, or 50, whichever is least. The second bound is for the buckets of a day:
 * tokens an instance still holds when it stops are lost, and a bucket that refills in a day does not
 * get them back soon. A bucket where that leaves nothing above the cost is asked on every call, as
 * before: the paid routes, the sign-up, the small limits of a day.
 *
 * The store gives less than was asked when the bucket runs low: at most `LEASE_SHARE` of what it
 * holds, and never less than the call's cost.
 */
export const LEASE_SHARE = 0.25
const LEASE_PART_OF_BUCKET = 5
const LEASE_REFILL_SECONDS = 300
const LEASE_MAX = 50
export const leaseWant = (bucket: Bucket) => {
  const cost = bucket.cost ?? 1
  const ahead = Math.min(
    bucket.capacity / LEASE_PART_OF_BUCKET,
    bucket.refillPerSecond * LEASE_REFILL_SECONDS,
    LEASE_MAX,
  )
  return Math.max(cost, Math.floor(ahead))
}

/** The bucket of WebSocket upgrades from one address. */
export const upgradeBucket = (address: string): Bucket => ({
  key: addressKey(address, 'ws'),
  capacity: WS_UPGRADES_PER_MINUTE,
  refillPerSecond: perMinute(WS_UPGRADES_PER_MINUTE),
})

// ---------------------------------------------------------------------------------------------
// The paid quotas
// ---------------------------------------------------------------------------------------------

/**
 * A quota on a call that costs money, or that a provider counts.
 *
 * "New" is a caller with no `users` row: signed out, or a Firebase account that has not sent the
 * sign-up form. Such an account costs an email address, so it is counted by IP address. A member is
 * counted by account. Each number is a bucket's capacity, refilled evenly over 24 hours: it is what
 * can be used at once after a quiet day, and a day that starts full can reach twice the number.
 *
 * The two ceilings count everyone together, new callers apart from members, so that throwaway
 * accounts cannot use up what members are owed.
 */
export type PaidQuota = {
  /** Per IP address a day, for a caller with no `users` row. */
  newPerAddress: number
  /** Per account a day, for a member. Null when something else counts members. */
  memberPerAccount: number | null
  /** For the whole site a day, callers with no `users` row. */
  ceilingNew: number
  /** For the whole site a day, members. */
  ceilingMembers: number
  /** New callers and members share one ceiling, of `ceilingNew`. */
  sharedCeiling?: boolean
  /**
   * What happens when the store cannot be asked. False (the default) refuses the call: a count
   * nobody can read must not spend money. True lets it through, for a provider that bills nothing.
   */
  failOpen?: boolean
}

export const PAID_QUOTAS = {
  // OpenAI, by the minute of audio: about $0.14 for the longest recording the model takes.
  transcribe: {newPerAddress: 3, memberPerAccount: 5, ceilingNew: 12, ceilingMembers: 8},
  // Gemini, one extraction of a profile from a text, a link or a transcript: up to about $0.05.
  extract: {newPerAddress: 5, memberPerAccount: 10, ceilingNew: 25, ceilingMembers: 15},
  // Gemini, the duplicate check of a new interest, cause or line of work: about $0.001.
  'option-check': {newPerAddress: 20, memberPerAccount: 60, ceilingNew: 100, ceilingMembers: 200},
  // GeoDB's free plan: 1,000 lookups a day, refused past that and never billed. The two ceilings add
  // up to 500 because a bucket can let through twice its capacity in a day.
  geodb: {
    newPerAddress: 30,
    memberPerAccount: 100,
    ceilingNew: 150,
    ceilingMembers: 350,
    failOpen: true,
  },
  // Gemini, one question to the help assistant: about $0.02. Members are counted by the hour on the
  // stored questions (ask-help.ts), and the ceiling is `ASSISTANT_DAILY_CEILING`, counted there too:
  // the buckets here make the count hold when many questions arrive at once.
  assistant: {
    newPerAddress: 15,
    memberPerAccount: null,
    ceilingNew: 100,
    ceilingMembers: 100,
    sharedCeiling: true,
  },
} as const satisfies Record<string, PaidQuota>

export type PaidQuotaName = keyof typeof PAID_QUOTAS

/** The routes whose quota is taken before the request body is read. The others take it in the handler. */
export const ROUTE_QUOTAS: Partial<Record<APIPath, PaidQuotaName>> = {
  'transcribe-audio': 'transcribe',
  'search-location': 'geodb',
  'search-near-city': 'geodb',
  'ask-help': 'assistant',
}

/** The buckets of one paid call: the caller's own first, then the site's ceiling. */
export const quotaBuckets = (
  name: PaidQuotaName,
  caller: {memberId: string | undefined; address: string},
): {own: Bucket | undefined; ceiling: Bucket; kind: 'new' | 'members'} => {
  const quota: PaidQuota = PAID_QUOTAS[name]
  const kind = caller.memberId ? 'members' : 'new'
  const own = caller.memberId
    ? quota.memberPerAccount === null
      ? undefined
      : dailyBucket(`q:${name}:u:${caller.memberId}`, quota.memberPerAccount)
    : caller.address
      ? dailyBucket(`q:${name}:a:${caller.address}`, quota.newPerAddress)
      : undefined
  const ceiling = quota.sharedCeiling
    ? dailyBucket(`g:${name}`, quota.ceilingNew)
    : dailyBucket(`g:${name}:${kind}`, kind === 'members' ? quota.ceilingMembers : quota.ceilingNew)
  return {own, ceiling, kind}
}

/**
 * GeoDB's free plan takes one request a second. One token, refilled a little slower than that: the
 * API never sends faster than the provider takes, whichever instance sends.
 */
export const GEODB_MIN_INTERVAL_MS = 1100
export const geodbPaceBucket = (): Bucket => ({
  key: 'g:geodb:pace',
  capacity: 1,
  refillPerSecond: 1000 / GEODB_MIN_INTERVAL_MS,
})
/** How long a search waits for its turn before it is told to try again. */
export const GEODB_MAX_WAIT_MS = 2500

/** A bucket of one token that takes `seconds` to refill: whoever gets the token does the thing once. */
export const onceBucket = (what: string, seconds: number): Bucket => ({
  key: `n:${what}`,
  capacity: 1,
  refillPerSecond: 1 / seconds,
})
