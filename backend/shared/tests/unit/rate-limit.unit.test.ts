jest.mock('shared/supabase/init', () => ({
  RATE_LIMIT_POOL_SIZE: 3,
  createRateLimitClient: jest.fn(),
  createSupabaseDirectClient: jest.fn(),
}))
jest.mock('common/discord/core', () => ({sendDiscordMessage: jest.fn()}))

import {API, type APIPath} from 'common/api/schema'
import {sendDiscordMessage} from 'common/discord/core'
import {QUOTA_CEILING_CODE, QUOTA_OWN_CODE, QUOTA_UNAVAILABLE_CODE} from 'common/rate-limit'
import {
  ADDRESS_FACTOR,
  bucketsFor,
  CLASS_LIMITS,
  countedAddress,
  DIRECTORY_PER_DAY,
  PAID_QUOTAS,
  quotaBuckets,
  rateLimitClassOf,
  ROUTE_QUOTAS,
  WEB_SERVER_LIMIT,
} from 'shared/rate-limit/limits'
import {
  announceOnce,
  assertQuota,
  giveBackQuota,
  quotaError,
  resetKnownMembers,
  takeQuota,
  waitInWords,
} from 'shared/rate-limit/quotas'
import {
  giveBackTokens,
  paidQuotaMode,
  rateLimitMode,
  REFUSAL_MEMORY_MS,
  resetRateLimitMemory,
  STORE_TIMEOUT_MS,
  takeTokens,
  warmRateLimitStore,
} from 'shared/rate-limit/store'
import {createRateLimitClient, createSupabaseDirectClient} from 'shared/supabase/init'
import {addressGroup} from 'shared/websockets/limits'

const ALLOWED = {allowed: true, retry_after_seconds: 0, refused_key: null}
const refusedBy = (key: string, seconds = 30) => ({
  allowed: false,
  retry_after_seconds: seconds,
  refused_key: key,
})

/** The store: `one` answers each call to `rate_limit_take`. */
let one: jest.Mock
/** The main pool, asked whether a caller has a `users` row. */
let oneOrNone: jest.Mock

beforeEach(() => {
  jest.useFakeTimers()
  resetRateLimitMemory()
  resetKnownMembers()
  delete process.env.RATE_LIMIT_MODE
  delete process.env.PAID_QUOTA_MODE
  delete process.env.RATE_LIMIT_STORE_TIMEOUT_MS
  one = jest.fn().mockResolvedValue(ALLOWED)
  oneOrNone = jest.fn().mockResolvedValue(null)
  ;(createRateLimitClient as jest.Mock).mockReturnValue({one})
  ;(createSupabaseDirectClient as jest.Mock).mockReturnValue({oneOrNone})
})

afterEach(() => {
  jest.useRealTimers()
})

const keysSent = (call = 0) => one.mock.calls[call][1].keys as string[]

describe('the class of a route', () => {
  const names = Object.keys(API) as APIPath[]

  it('exists for every route', () => {
    for (const name of names) {
      const cls = rateLimitClassOf(name)
      expect(cls === 'none' || cls in CLASS_LIMITS).toBe(true)
    }
  })

  // A route that is not limited is a decision. This list is that decision: change it on purpose.
  it('takes only the health check out of the limiter', () => {
    expect(names.filter((name) => rateLimitClassOf(name) === 'none')).toEqual(['health'])
  })

  it('comes from the method and the sign-in when the route names none', () => {
    expect(rateLimitClassOf('me')).toBe('read')
    expect(rateLimitClassOf('update-notif-settings')).toBe('write')
    expect(rateLimitClassOf('get-events')).toBe('public')
    // Routes that had no limit at all before.
    expect(rateLimitClassOf('ban-user')).toBe('write')
    expect(rateLimitClassOf('get-channel-messages')).toBe('read')
  })

  it('is the one the route names', () => {
    expect(rateLimitClassOf('get-profiles')).toBe('directory')
    expect(rateLimitClassOf('create-private-user-message')).toBe('reach')
    expect(rateLimitClassOf('user/by-id/:id/block')).toBe('reach')
    expect(rateLimitClassOf('transcribe-audio')).toBe('paid')
    expect(rateLimitClassOf('create-user-and-profile')).toBe('signup')
    // Polled once a second during an import: the extraction itself is a paid quota.
    expect(rateLimitClassOf('llm-extract-profile')).toBe('read')
  })

  it('names a paid quota only for routes that exist', () => {
    for (const name of Object.keys(ROUTE_QUOTAS)) expect(names).toContain(name)
  })
})

describe('the buckets of a call', () => {
  const keys = (name: APIPath, uid: string | undefined, address: string) =>
    bucketsFor(name, uid, address).map((b) => b.key)

  it('counts a signed-in call by account, and by address at five times the limit', () => {
    const [account, address] = bucketsFor('me', 'user-1', '203.0.113.7')
    expect(account).toEqual({key: 'u:read:user-1', capacity: 60, refillPerSecond: 2})
    expect(address).toEqual({
      key: 'a:read:203.0.113.7',
      capacity: 60 * ADDRESS_FACTOR,
      refillPerSecond: 2 * ADDRESS_FACTOR,
    })
  })

  it("counts a read of the caller's own record as a read, with no limit of the day", () => {
    // The app reads the member's own account through a `directory` route on every page load.
    expect(keys('user/by-id/:id', 'user-1', '203.0.113.7')).toEqual([
      'u:directory:user-1',
      'a:directory:203.0.113.7',
      'u:directory:day:user-1',
    ])
    const own = bucketsFor('user/by-id/:id', 'user-1', '203.0.113.7', {ownRecord: true})
    expect(own.map((b) => b.key)).toEqual(['u:read:user-1', 'a:read:203.0.113.7'])
    expect(own[0].capacity).toBe(CLASS_LIMITS.read.burst)
    // Only for a `directory` route, and only for a caller who is somebody.
    expect(bucketsFor('me/update', 'user-1', '', {ownRecord: true})[0].key).toBe('u:write:user-1')
    expect(
      bucketsFor('get-user-and-profile', undefined, '203.0.113.7', {ownRecord: true})[0].key,
    ).toBe('a:public:203.0.113.7')
  })

  it("counts the web server's signed-out calls in one bucket, not by Vercel's address", () => {
    const [bucket, ...rest] = bucketsFor('get-user-and-profile', undefined, '76.76.21.9', {
      webServer: true,
    })
    expect(rest).toEqual([])
    expect(bucket).toEqual({
      key: 's:web',
      capacity: WEB_SERVER_LIMIT.burst,
      refillPerSecond: WEB_SERVER_LIMIT.perMinute / 60,
    })
    // A signed-in call is counted by its account whatever it carries.
    expect(bucketsFor('me', 'user-1', '76.76.21.9', {webServer: true})[0].key).toBe('u:read:user-1')
  })

  it('counts a signed-out call by address, in the public bucket whatever the route', () => {
    expect(keys('get-events', undefined, '203.0.113.7')).toEqual(['a:public:203.0.113.7'])
    // A token that did not verify on a route that needs one: the same bucket.
    expect(keys('me', undefined, '203.0.113.7')).toEqual(['a:public:203.0.113.7'])
    expect(keys('transcribe-audio', undefined, '203.0.113.7')).toEqual(['a:public:203.0.113.7'])
  })

  it('takes nothing for the health check', () => {
    expect(bucketsFor('health', undefined, '203.0.113.7')).toEqual([])
  })

  it('adds the day of the directory to its routes', () => {
    const buckets = bucketsFor('get-profiles', 'user-1', '203.0.113.7')
    expect(buckets.map((b) => b.key)).toEqual([
      'u:directory:user-1',
      'a:directory:203.0.113.7',
      'u:directory:day:user-1',
    ])
    expect(buckets[2].capacity).toBe(DIRECTORY_PER_DAY)
    expect(buckets[2].refillPerSecond).toBeCloseTo(DIRECTORY_PER_DAY / 86400)
  })

  it('adds the limit by day of a route: by account, or by address', () => {
    expect(keys('user/by-id/:id/block', 'user-1', '203.0.113.7')).toContain('u:blocks:day:user-1')
    expect(keys('create-private-user-message', 'user-1', '203.0.113.7')).toContain(
      'u:messages:day:user-1',
    )
    expect(keys('create-user-and-profile', 'new-account', '203.0.113.7')).toContain(
      'a:signups:day:203.0.113.7',
    )
    expect(keys('contact', undefined, '203.0.113.7')).toEqual([
      'a:public:203.0.113.7',
      'a:contact:day:203.0.113.7',
    ])
    // The two report routes share one count.
    expect(keys('report', 'user-1', '')).toContain('u:reports:day:user-1')
    expect(keys('report-forum-post', 'user-1', '')).toContain('u:reports:day:user-1')
  })

  it('does not count a loopback address: a developer, a test, never a caller behind Cloud Run', () => {
    expect(countedAddress('127.0.0.1')).toBe('')
    expect(countedAddress('::1')).toBe('')
    expect(countedAddress('::ffff:127.0.0.1')).toBe('')
    expect(countedAddress('203.0.113.7')).toBe('203.0.113.7')
    expect(countedAddress('10.0.0.5')).toBe('10.0.0.5')
    expect(countedAddress('2001:db8:1:2:aaaa::1')).toBe('2001:db8:1:2::/64')
  })

  it('counts by account alone when the address is not known', () => {
    expect(keys('me', 'user-1', '')).toEqual(['u:read:user-1'])
    expect(keys('get-events', undefined, '')).toEqual([])
  })

  it('is keyed on the address group: IPv4 whole, IPv6 by /64, a mapped address as its IPv4', () => {
    const key = (address: string) => keys('get-events', undefined, addressGroup(address))[0]
    expect(key('203.0.113.7')).toBe('a:public:203.0.113.7')
    expect(key('2001:db8:1:2:aaaa::1')).toBe(key('2001:db8:1:2:bbbb::9'))
    expect(key('2001:db8:1:2::1')).not.toBe(key('2001:db8:1:3::1'))
    expect(key('::ffff:203.0.113.7')).toBe('a:public:203.0.113.7')
  })
})

describe('takeTokens', () => {
  const bucket = {key: 'u:read:user-1', capacity: 60, refillPerSecond: 2}
  const other = {key: 'a:read:203.0.113.7', capacity: 300, refillPerSecond: 10}

  it('asks the store once, for all the buckets together', async () => {
    await expect(takeTokens([bucket, other])).resolves.toEqual({status: 'allowed'})
    expect(one).toHaveBeenCalledTimes(1)
    const [sql, values] = one.mock.calls[0]
    expect(sql).toContain('rate_limit_take(')
    expect(values).toEqual({
      keys: ['u:read:user-1', 'a:read:203.0.113.7'],
      capacities: [60, 300],
      refills: [2, 10],
      costs: [1, 1],
    })
  })

  it('never sends the same key twice in one call', async () => {
    await takeTokens([bucket, {...bucket}])
    expect(keysSent()).toEqual(['u:read:user-1'])
  })

  it('does not ask the store for no bucket at all', async () => {
    await expect(takeTokens([])).resolves.toEqual({status: 'allowed'})
    expect(one).not.toHaveBeenCalled()
  })

  it('says which bucket refused, and for how long', async () => {
    one.mockResolvedValue(refusedBy(other.key, 12.5))
    await expect(takeTokens([bucket, other])).resolves.toEqual({
      status: 'refused',
      bucket: other,
      retryAfterSeconds: 12.5,
      remembered: false,
    })
  })

  describe('remembered refusals', () => {
    it('refuses the same key again without asking the store', async () => {
      one.mockResolvedValue(refusedBy(bucket.key, 30))
      await takeTokens([bucket, other])
      jest.advanceTimersByTime(10_000)

      const again = await takeTokens([bucket])
      expect(again).toMatchObject({status: 'refused', bucket, remembered: true})
      // What is left of the wait the store announced.
      expect((again as {retryAfterSeconds: number}).retryAfterSeconds).toBeCloseTo(20, 0)
      expect(one).toHaveBeenCalledTimes(1)
    })

    it('does not refuse a call that does not name the refused bucket', async () => {
      one.mockResolvedValueOnce(refusedBy(bucket.key))
      await takeTokens([bucket, other])
      await expect(takeTokens([other])).resolves.toEqual({status: 'allowed'})
    })

    it('asks again once the bucket has refilled', async () => {
      one.mockResolvedValueOnce(refusedBy(bucket.key, 5))
      await takeTokens([bucket])
      jest.advanceTimersByTime(5001)
      await expect(takeTokens([bucket])).resolves.toEqual({status: 'allowed'})
      expect(one).toHaveBeenCalledTimes(2)
    })

    it('forgets a long refusal after a minute, so a raised limit takes effect', async () => {
      one.mockResolvedValueOnce(refusedBy(bucket.key, 6 * 3600))
      await takeTokens([bucket])
      jest.advanceTimersByTime(REFUSAL_MEMORY_MS - 1)
      await expect(takeTokens([bucket])).resolves.toMatchObject({remembered: true})
      jest.advanceTimersByTime(2)
      await expect(takeTokens([bucket])).resolves.toEqual({status: 'allowed'})
    })

    it('is neither read nor written when the caller says so', async () => {
      one.mockResolvedValue(refusedBy(bucket.key, 30))
      await takeTokens([bucket], {remember: false})
      await takeTokens([bucket], {remember: false})
      expect(one).toHaveBeenCalledTimes(2)
    })
  })

  describe('a store that does not answer', () => {
    it('answers unavailable when the store throws, and never throws itself', async () => {
      one.mockRejectedValue(new Error('connection refused'))
      await expect(takeTokens([bucket])).resolves.toEqual({status: 'unavailable', reason: 'error'})
    })

    it('answers unavailable when there is no client to ask', async () => {
      ;(createRateLimitClient as jest.Mock).mockImplementation(() => {
        throw new Error("Can't connect to Supabase")
      })
      await expect(takeTokens([bucket])).resolves.toEqual({status: 'unavailable', reason: 'error'})
    })

    it('gives up after the timeout when the store is slow', async () => {
      one.mockReturnValue(new Promise(() => undefined))
      const result = takeTokens([bucket])
      await jest.advanceTimersByTimeAsync(STORE_TIMEOUT_MS - 1)
      let settled = false
      void result.then(() => (settled = true))
      await Promise.resolve()
      expect(settled).toBe(false)
      await jest.advanceTimersByTimeAsync(1)
      await expect(result).resolves.toEqual({status: 'unavailable', reason: 'timeout'})
    })

    it('waits as long as the caller allows', async () => {
      one.mockReturnValue(new Promise(() => undefined))
      const result = takeTokens([bucket], {timeoutMs: 2000})
      await jest.advanceTimersByTimeAsync(1999)
      let settled = false
      void result.then(() => (settled = true))
      await Promise.resolve()
      expect(settled).toBe(false)
      await jest.advanceTimersByTimeAsync(1)
      await expect(result).resolves.toMatchObject({status: 'unavailable'})
    })

    it('reads the timeout from RATE_LIMIT_STORE_TIMEOUT_MS', async () => {
      process.env.RATE_LIMIT_STORE_TIMEOUT_MS = '50'
      one.mockReturnValue(new Promise(() => undefined))
      const result = takeTokens([bucket])
      await jest.advanceTimersByTimeAsync(50)
      await expect(result).resolves.toEqual({status: 'unavailable', reason: 'timeout'})
    })

    it('stops asking for a minute when the table or the function is missing', async () => {
      one.mockRejectedValue(Object.assign(new Error('function does not exist'), {code: '42883'}))
      await expect(takeTokens([bucket])).resolves.toEqual({
        status: 'unavailable',
        reason: 'missing',
      })
      await expect(takeTokens([bucket])).resolves.toEqual({status: 'unavailable', reason: 'paused'})
      await expect(takeTokens([other])).resolves.toEqual({status: 'unavailable', reason: 'paused'})
      expect(one).toHaveBeenCalledTimes(1)

      // The migration is applied: the next check after the minute finds the store.
      one.mockResolvedValue(ALLOWED)
      jest.advanceTimersByTime(60_001)
      await expect(takeTokens([bucket])).resolves.toEqual({status: 'allowed'})
    })

    it('leaves the store alone for ten seconds after three failures in a row', async () => {
      one.mockRejectedValue(new Error('connection refused'))
      for (let i = 0; i < 3; i++) await takeTokens([bucket])
      expect(one).toHaveBeenCalledTimes(3)

      await expect(takeTokens([bucket])).resolves.toEqual({status: 'unavailable', reason: 'paused'})
      expect(one).toHaveBeenCalledTimes(3)

      one.mockResolvedValue(ALLOWED)
      jest.advanceTimersByTime(10_001)
      await expect(takeTokens([bucket])).resolves.toEqual({status: 'allowed'})
    })

    describe('while a connection is being opened', () => {
      // No connection is free and the pool may open one: the next query pays for a handshake.
      const opening = {idleCount: 0, totalCount: 0}
      const useClient = (pool: object) =>
        (createRateLimitClient as jest.Mock).mockReturnValue({one, $pool: pool})
      const timedOut = async () => {
        const result = takeTokens([bucket])
        await jest.advanceTimersByTimeAsync(STORE_TIMEOUT_MS)
        return result
      }

      it('a timeout says "connecting", and does not open the breaker', async () => {
        useClient(opening)
        one.mockReturnValue(new Promise(() => undefined))
        for (let i = 0; i < 4; i++) {
          await expect(timedOut()).resolves.toEqual({status: 'unavailable', reason: 'connecting'})
        }
        // Four in a row, where three real failures would have paused the store: it is asked again.
        one.mockResolvedValue(ALLOWED)
        await expect(takeTokens([bucket])).resolves.toEqual({status: 'allowed'})
      })

      it('a store that never lets a connection open is noticed after six', async () => {
        useClient(opening)
        one.mockReturnValue(new Promise(() => undefined))
        for (let i = 0; i < 6; i++) await timedOut()
        await expect(timedOut()).resolves.toEqual({status: 'unavailable', reason: 'timeout'})
      })

      it('a timeout on a connection that was free is a real one', async () => {
        useClient({idleCount: 1, totalCount: 1})
        one.mockReturnValue(new Promise(() => undefined))
        await expect(timedOut()).resolves.toEqual({status: 'unavailable', reason: 'timeout'})
        // So is one when all the connections are busy: the store is behind.
        useClient({idleCount: 0, totalCount: 3})
        await expect(timedOut()).resolves.toEqual({status: 'unavailable', reason: 'timeout'})
      })
    })

    it('does not count a failure followed by an answer toward the three', async () => {
      one
        .mockRejectedValueOnce(new Error('blip'))
        .mockRejectedValueOnce(new Error('blip'))
        .mockResolvedValueOnce(ALLOWED)
        .mockRejectedValueOnce(new Error('blip'))
        .mockResolvedValue(ALLOWED)
      for (let i = 0; i < 4; i++) await takeTokens([bucket])
      await expect(takeTokens([bucket])).resolves.toEqual({status: 'allowed'})
    })
  })
})

describe('giving tokens back', () => {
  const own = {key: 'q:transcribe:u:member-1', capacity: 5, refillPerSecond: 5 / 86400}
  const ceiling = {key: 'g:transcribe:members', capacity: 8, refillPerSecond: 8 / 86400}

  it("adds each bucket's cost back, in one call", async () => {
    await giveBackTokens([own, {...ceiling, cost: 2}])
    expect(one).toHaveBeenCalledTimes(1)
    expect(keysSent()).toEqual([own.key, ceiling.key])
    expect(one.mock.calls[0][1].costs).toEqual([-1, -2])
    expect(one.mock.calls[0][1].capacities).toEqual([5, 8])
  })

  it('forgets a refusal remembered for the bucket', async () => {
    one.mockResolvedValueOnce(refusedBy(own.key, 3600))
    await expect(takeTokens([own])).resolves.toMatchObject({status: 'refused', remembered: false})
    await giveBackTokens([own])
    // Asked again, and not refused from memory.
    await expect(takeTokens([own])).resolves.toEqual({status: 'allowed'})
    expect(one).toHaveBeenCalledTimes(3)
  })

  it('asks nothing for nothing, and never throws', async () => {
    await giveBackTokens([])
    expect(one).not.toHaveBeenCalled()
    one.mockRejectedValue(new Error('down'))
    await expect(giveBackTokens([own])).resolves.toBeUndefined()
  })
})

describe('warmRateLimitStore', () => {
  it("opens the pool's three connections at once", async () => {
    await warmRateLimitStore()
    expect(one).toHaveBeenCalledTimes(3)
    expect(one).toHaveBeenCalledWith('select 1 as ok')
  })

  it('never throws, and asks nothing when both limiters are off', async () => {
    one.mockRejectedValue(new Error('down'))
    await expect(warmRateLimitStore()).resolves.toBeUndefined()
    one.mockClear()
    process.env.RATE_LIMIT_MODE = 'off'
    process.env.PAID_QUOTA_MODE = 'off'
    await warmRateLimitStore()
    expect(one).not.toHaveBeenCalled()
  })
})

describe('the modes', () => {
  it('enforce by default, and for a value that is not a mode', () => {
    expect(rateLimitMode()).toBe('enforce')
    expect(paidQuotaMode()).toBe('enforce')
    process.env.RATE_LIMIT_MODE = 'yes'
    expect(rateLimitMode()).toBe('enforce')
  })

  it('read each variable on its own, whatever its case', () => {
    process.env.RATE_LIMIT_MODE = ' Log '
    process.env.PAID_QUOTA_MODE = 'off'
    expect(rateLimitMode()).toBe('log')
    expect(paidQuotaMode()).toBe('off')
  })
})

describe('the paid quotas', () => {
  const NEW = {uid: 'no-profile', address: '203.0.113.7'}
  const MEMBER = {uid: 'member-1', address: '203.0.113.7'}
  const asMember = () => oneOrNone.mockResolvedValue({id: 'member-1'})

  it('count an account with no users row by address, under the ceiling of new accounts', async () => {
    const result = await takeQuota('transcribe', NEW)
    // What was taken comes back with the answer, for `giveBackQuota`.
    expect(result).toMatchObject({ok: true})
    expect((result as {taken: {key: string}[]}).taken.map((b) => b.key)).toEqual([
      'q:transcribe:a:203.0.113.7',
      'g:transcribe:new',
    ])
    expect(keysSent()).toEqual(['q:transcribe:a:203.0.113.7', 'g:transcribe:new'])
    expect(one.mock.calls[0][1].capacities).toEqual([
      PAID_QUOTAS.transcribe.newPerAddress,
      PAID_QUOTAS.transcribe.ceilingNew,
    ])
  })

  it('count a visitor the same way', async () => {
    await takeQuota('assistant', {uid: undefined, address: '203.0.113.7'})
    expect(oneOrNone).not.toHaveBeenCalled()
    expect(keysSent()).toEqual(['q:assistant:a:203.0.113.7', 'g:assistant'])
  })

  it('count a member by account, under the ceiling of members', async () => {
    asMember()
    await takeQuota('transcribe', MEMBER)
    expect(keysSent()).toEqual(['q:transcribe:u:member-1', 'g:transcribe:members'])
    expect(one.mock.calls[0][1].capacities).toEqual([
      PAID_QUOTAS.transcribe.memberPerAccount,
      PAID_QUOTAS.transcribe.ceilingMembers,
    ])
  })

  it('look a member up once, then remember', async () => {
    asMember()
    await takeQuota('extract', MEMBER)
    await takeQuota('extract', MEMBER)
    expect(oneOrNone).toHaveBeenCalledTimes(1)
  })

  it('count a caller as new when the database cannot say who they are', async () => {
    oneOrNone.mockRejectedValue(new Error('down'))
    await takeQuota('extract', MEMBER)
    expect(keysSent()).toEqual(['q:extract:a:203.0.113.7', 'g:extract:new'])
  })

  it('give the assistant one ceiling for everyone, and no bucket of their own to members', async () => {
    asMember()
    await takeQuota('assistant', MEMBER)
    expect(keysSent()).toEqual(['g:assistant'])
    expect(quotaBuckets('assistant', {memberId: undefined, address: 'x'}).ceiling.key).toBe(
      'g:assistant',
    )
  })

  it('wait longer for the store than an ordinary check does', async () => {
    one.mockReturnValue(new Promise(() => undefined))
    const result = takeQuota('transcribe', NEW)
    await jest.advanceTimersByTimeAsync(STORE_TIMEOUT_MS * 2)
    let settled = false
    void result.then(() => (settled = true))
    await Promise.resolve()
    expect(settled).toBe(false)
    await jest.advanceTimersByTimeAsync(2000)
    await expect(result).resolves.toMatchObject({ok: false, reason: 'unavailable'})
  })

  it("refuse with the caller's own quota, and say for how long", async () => {
    one.mockResolvedValue(refusedBy('q:transcribe:a:203.0.113.7', 3 * 3600 + 5))
    const result = await takeQuota('transcribe', NEW)
    expect(result).toEqual({ok: false, reason: 'own', retryAfterSeconds: 3 * 3600 + 5})
    expect(sendDiscordMessage).not.toHaveBeenCalled()

    const error = quotaError('transcribe', result as any)
    expect(error.code).toBe(429)
    expect(error.message).toContain('about 4 hours')
    expect(error.details).toMatchObject({context: QUOTA_OWN_CODE, quota: 'transcribe'})
  })

  it("refuse with a 503 at the site's ceiling, and tell Discord once", async () => {
    one
      .mockResolvedValueOnce(refusedBy('g:extract:new', 600))
      // The bucket of one token that makes the post happen once.
      .mockResolvedValueOnce(ALLOWED)
    const result = await takeQuota('extract', NEW)
    expect(result).toMatchObject({ok: false, reason: 'ceiling'})

    expect(keysSent(1)).toEqual(['n:ceiling:extract:new'])
    expect(sendDiscordMessage).toHaveBeenCalledTimes(1)
    const [content, channel] = (sendDiscordMessage as jest.Mock).mock.calls[0]
    expect(channel).toBe('health')
    expect(content).toContain(`ceiling of ${PAID_QUOTAS.extract.ceilingNew} a day for new accounts`)

    const error = quotaError('extract', result as any)
    expect(error.code).toBe(503)
    expect(error.details).toMatchObject({context: QUOTA_CEILING_CODE})
  })

  it('do not tell Discord again when another instance already has', async () => {
    one
      .mockResolvedValueOnce(refusedBy('g:extract:new', 600))
      .mockResolvedValueOnce(refusedBy('n:ceiling:extract:new', 80_000))
    await takeQuota('extract', NEW)
    expect(sendDiscordMessage).not.toHaveBeenCalled()
  })

  it('answer the city search and the assistant with a 429 at the ceiling, as their clients expect', () => {
    const refused = {ok: false as const, reason: 'ceiling' as const, retryAfterSeconds: 60}
    expect(quotaError('geodb', refused).code).toBe(429)
    expect(quotaError('assistant', refused).code).toBe(429)
  })

  describe('when the store does not answer', () => {
    beforeEach(() => one.mockRejectedValue(new Error('down')))

    it('refuse what costs money: an unknown count must not spend it', async () => {
      for (const name of ['transcribe', 'extract', 'option-check', 'assistant'] as const) {
        resetRateLimitMemory()
        const result = await takeQuota(name, NEW)
        expect(result).toMatchObject({ok: false, reason: 'unavailable'})
        const error = quotaError(name, result as any)
        expect(error.code).toBe(503)
        expect(error.details).toMatchObject({context: QUOTA_UNAVAILABLE_CODE})
      }
    })

    it('let the city search through: its provider bills nothing', async () => {
      await expect(takeQuota('geodb', NEW)).resolves.toEqual({ok: true, taken: []})
    })

    it('let everything through in log mode', async () => {
      process.env.PAID_QUOTA_MODE = 'log'
      await expect(takeQuota('transcribe', NEW)).resolves.toEqual({ok: true, taken: []})
    })
  })

  it('let a refused call through in log mode', async () => {
    process.env.PAID_QUOTA_MODE = 'log'
    one.mockResolvedValue(refusedBy('q:transcribe:a:203.0.113.7'))
    // Nothing was taken, so there is nothing to give back.
    await expect(takeQuota('transcribe', NEW)).resolves.toEqual({ok: true, taken: []})
  })

  it('count nothing when off', async () => {
    process.env.PAID_QUOTA_MODE = 'off'
    await expect(takeQuota('transcribe', NEW)).resolves.toEqual({ok: true, taken: []})
    expect(one).not.toHaveBeenCalled()
    expect(oneOrNone).not.toHaveBeenCalled()
  })

  it('are not switched by RATE_LIMIT_MODE', async () => {
    process.env.RATE_LIMIT_MODE = 'off'
    one.mockResolvedValue(refusedBy('q:transcribe:a:203.0.113.7'))
    await expect(takeQuota('transcribe', NEW)).resolves.toMatchObject({ok: false, reason: 'own'})
  })
})

describe('a paid call given back', () => {
  const MEMBER = {uid: 'member-1', address: '203.0.113.7'}

  it("returns to the caller's quota and to the ceiling what `assertQuota` took", async () => {
    oneOrNone.mockResolvedValue({id: 'member-1'})
    const taken = await assertQuota('transcribe', MEMBER)
    expect(taken.map((b) => b.key)).toEqual(['q:transcribe:u:member-1', 'g:transcribe:members'])

    await giveBackQuota(taken)
    expect(keysSent(1)).toEqual(['q:transcribe:u:member-1', 'g:transcribe:members'])
    expect(one.mock.calls[1][1].costs).toEqual([-1, -1])
  })
})

describe('the wait a refusal announces', () => {
  it('is said in minutes or hours, never "a minute" for a bucket of a day', () => {
    expect(waitInWords(20)).toBe('a minute')
    expect(waitInWords(60)).toBe('a minute')
    expect(waitInWords(61)).toBe('about 2 minutes')
    expect(waitInWords(48 * 60)).toBe('about 48 minutes')
    expect(waitInWords(60 * 60)).toBe('about 1 hour')
    expect(waitInWords(5 * 60 * 60 + 1)).toBe('about 6 hours')
  })

  it("is in the city search's refusal, for the caller's quota and for the ceiling", () => {
    // 30 a day for a new caller: one search every 48 minutes.
    const own = quotaError('geodb', {ok: false, reason: 'own', retryAfterSeconds: 48 * 60})
    expect(own.message).toBe('Too many searches, try again in about 48 minutes.')
    expect(own.details).toMatchObject({retryAfterSeconds: 48 * 60})
    const ceiling = quotaError('geodb', {ok: false, reason: 'ceiling', retryAfterSeconds: 600})
    expect(ceiling.message).toBe('Too many searches, try again in about 10 minutes.')
  })
})

describe('announceOnce', () => {
  it('posts when it gets the token', async () => {
    await announceOnce('provider:gemini', 3600, 'Gemini refuses calls')
    expect(keysSent()).toEqual(['n:provider:gemini'])
    expect(one.mock.calls[0][1].refills[0]).toBeCloseTo(1 / 3600)
    expect(sendDiscordMessage).toHaveBeenCalledWith('Gemini refuses calls', 'health')
  })

  it('says nothing when the store cannot tell whether it was said', async () => {
    one.mockRejectedValue(new Error('down'))
    await announceOnce('provider:gemini', 3600, 'Gemini refuses calls')
    expect(sendDiscordMessage).not.toHaveBeenCalled()
  })
})
