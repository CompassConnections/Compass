jest.mock('shared/supabase/init')
jest.mock('shared/analytics')
jest.mock('common/discord/core', () => ({sendDiscordMessage: jest.fn()}))
jest.mock('shared/rate-limit/store', () => ({
  ...jest.requireActual('shared/rate-limit/store'),
  takeTokens: jest.fn(),
  storePaused: jest.fn(),
}))
// Deployed, as far as the post to Discord goes: a developer's machine posts nothing.
jest.mock('common/hosting/constants', () => ({
  ...jest.requireActual('common/hosting/constants'),
  IS_LOCAL: false,
}))
jest.mock('shared/rate-limit/quotas', () => ({
  ...jest.requireActual('shared/rate-limit/quotas'),
  assertQuota: jest.fn(),
  giveBackQuota: jest.fn(),
}))
jest.mock('firebase-admin', () => ({
  auth: jest.fn(() => ({
    // The token is the account, or the error code Firebase would answer with.
    verifyIdToken: jest.fn(async (token: string) => {
      if (token.startsWith('auth/')) throw Object.assign(new Error('Rejected'), {code: token})
      return {user_id: token}
    }),
  })),
}))

import {typedEndpoint} from 'api/helpers/endpoint'
import {
  giveBackUnspentQuota,
  keepQuota,
  rateLimit,
  resetFallbackPost,
  resetOwnRecordMemory,
} from 'api/helpers/rate-limit'
import {API, type APIPath} from 'common/api/schema'
import {APIError} from 'common/api/utils'
import {sendDiscordMessage} from 'common/discord/core'
import {WEB_SERVER_KEY_HEADER} from 'common/rate-limit'
import {getIp} from 'shared/analytics'
import {rateLimitClassOf} from 'shared/rate-limit/limits'
import {assertQuota, giveBackQuota} from 'shared/rate-limit/quotas'
import {storePaused, takeTokens} from 'shared/rate-limit/store'
import {createSupabaseDirectClient} from 'shared/supabase/init'

const ALLOWED = {status: 'allowed'} as const
const UNAVAILABLE = {status: 'unavailable', reason: 'error'} as const
const refusedBy = (key: string, capacity = 60, retryAfterSeconds = 12.2, remembered = false) => ({
  status: 'refused' as const,
  bucket: {key, capacity, refillPerSecond: 1},
  retryAfterSeconds,
  remembered,
})

/** Runs the limiter of `name` on a request, and says how it went on: `next()` or `next(error)`. */
const call = async (
  name: APIPath,
  token?: string,
  address = '203.0.113.7',
  // What the request names: a path parameter, a query, another header.
  more: {params?: object; query?: object; headers?: Record<string, string>} = {},
) => {
  ;(getIp as jest.Mock).mockReturnValue(address)
  const headers: Record<string, string> = {
    ...(token ? {authorization: `Bearer ${token}`} : {}),
    ...more.headers,
  }
  const req = {
    get: (h: string) => headers[h.toLowerCase()],
    headers,
    socket: {},
    params: more.params ?? {},
    query: more.query ?? {},
  } as any
  const sent: Record<string, string> = {}
  const res = {
    locals: {} as Record<string, any>,
    setHeader: (k: string, v: string) => (sent[k] = v),
  } as any
  const next = jest.fn()
  await rateLimit(name)(req, res, next)
  expect(next).toHaveBeenCalledTimes(1)
  const error = next.mock.calls[0][0] as APIError | undefined
  return {error, passed: error === undefined, headers: sent, res, req}
}

/** A route of each class, with what the count in memory says about it (`rateLimited`). */
const ROUTES: {name: APIPath; cls: string}[] = [
  {name: 'get-notifications', cls: 'read'},
  {name: 'update-notif-settings', cls: 'write'},
  {name: 'get-profiles', cls: 'directory'},
  {name: 'create-private-user-message', cls: 'reach'},
  {name: 'create-user-and-profile', cls: 'signup'},
  {name: 'get-events', cls: 'public'},
]

beforeEach(() => {
  delete process.env.RATE_LIMIT_MODE
  delete process.env.PAID_QUOTA_MODE
  delete process.env.API_RATE_LIMIT_PER_MIN_AUTHED
  delete process.env.WEB_SERVER_KEY
  resetOwnRecordMemory()
  resetFallbackPost()
  ;(storePaused as jest.Mock).mockReset().mockReturnValue(false)
  ;(takeTokens as jest.Mock).mockReset()
  ;(giveBackQuota as jest.Mock).mockReset()
  ;(sendDiscordMessage as jest.Mock).mockReset()
  ;(takeTokens as jest.Mock).mockResolvedValue(ALLOWED)
  ;(assertQuota as jest.Mock).mockResolvedValue(undefined)
})

it('has the routes of these tests in the class each stands for', () => {
  for (const {name, cls} of ROUTES) expect(rateLimitClassOf(name)).toBe(cls)
})

describe('the limiter, enforcing', () => {
  it('lets a call through when every bucket has room', async () => {
    const {passed} = await call('me', 'user-1')
    expect(passed).toBe(true)
    expect((takeTokens as jest.Mock).mock.calls[0][0].map((b: any) => b.key)).toEqual([
      'u:read:user-1',
      'a:read:203.0.113.7',
    ])
  })

  it('refuses with the 429 and the headers the old limiter sent', async () => {
    ;(takeTokens as jest.Mock).mockResolvedValue(refusedBy('u:read:user-1', 60, 12.2))
    const {error, headers} = await call('me', 'user-1')
    expect(error).toBeInstanceOf(APIError)
    expect(error).toMatchObject({
      code: 429,
      message: 'Too Many Requests: rate limit exceeded.',
    })
    expect(headers).toEqual({
      'X-RateLimit-Limit': '60',
      'X-RateLimit-Remaining': '0',
      'X-RateLimit-Reset': '13',
      'Retry-After': '13',
    })
  })

  it('limits a route that had no limit before', async () => {
    expect((API['me'] as {rateLimited?: boolean}).rateLimited).toBeFalsy()
    ;(takeTokens as jest.Mock).mockResolvedValue(refusedBy('u:read:user-1'))
    expect((await call('me', 'user-1')).error).toMatchObject({code: 429})
  })

  it('never limits the health check, and asks nothing for it', async () => {
    ;(takeTokens as jest.Mock).mockResolvedValue(refusedBy('a:public:203.0.113.7'))
    expect((await call('health')).passed).toBe(true)
    expect(takeTokens).not.toHaveBeenCalled()
  })

  it('counts a token that does not verify by address, then answers 401', async () => {
    const {error} = await call('me', 'auth/argument-error')
    expect((takeTokens as jest.Mock).mock.calls[0][0].map((b: any) => b.key)).toEqual([
      'a:public:203.0.113.7',
    ])
    expect(error).toMatchObject({code: 401})
  })

  it('refuses a flood of bad tokens with a 429 before it answers 401', async () => {
    ;(takeTokens as jest.Mock).mockResolvedValue(refusedBy('a:public:203.0.113.7'))
    expect((await call('me', 'auth/argument-error')).error).toMatchObject({code: 429})
  })

  it('answers 401 without credentials on a route that needs them', async () => {
    expect((await call('me')).error).toMatchObject({code: 401})
  })

  it('lets a signed-out call through on a route open to all', async () => {
    expect((await call('get-events')).passed).toBe(true)
  })

  it('counts a call from this machine by account alone, and a signed-out one not at all', async () => {
    await call('me', 'user-1', '::ffff:127.0.0.1')
    await call('get-events', undefined, '127.0.0.1')
    const keys = (takeTokens as jest.Mock).mock.calls.map(([buckets]) =>
      buckets.map((b: any) => b.key),
    )
    expect(keys).toEqual([['u:read:user-1'], []])
  })

  it('lets the call through when the limiter itself breaks: never a 500', async () => {
    ;(takeTokens as jest.Mock).mockRejectedValue(new Error('a bug in the limiter'))
    for (const {name} of ROUTES) expect((await call(name, 'user-1')).passed).toBe(true)
  })
})

describe('when the store does not answer', () => {
  beforeEach(() => (takeTokens as jest.Mock).mockResolvedValue(UNAVAILABLE))

  it.each(ROUTES)('lets a $cls call through', async ({name}) => {
    expect((await call(name, 'user-1')).passed).toBe(true)
  })

  it('still counts in memory, on the routes that were counted there', async () => {
    process.env.API_RATE_LIMIT_PER_MIN_AUTHED = '3'
    const uid = 'fallback-user'
    for (let i = 0; i < 3; i++) expect((await call('get-my-stars', uid)).passed).toBe(true)
    // `me` was never counted in memory: it is let through, and takes nothing from the count.
    expect((await call('me', uid)).passed).toBe(true)
    // `get-profiles` was: the fourth counted call of the minute is refused, as before the store.
    const {error, headers} = await call('get-profiles', uid)
    expect(error).toMatchObject({code: 429})
    expect(headers['X-RateLimit-Limit']).toBe('3')
    expect(headers['Retry-After']).toBeDefined()
  })

  it('refuses a paid route, through its quota', async () => {
    ;(assertQuota as jest.Mock).mockRejectedValue(
      new APIError(503, 'This is not available just now. Try again in a minute.', {
        retryAfterSeconds: 60,
      }),
    )
    const {error, headers} = await call('transcribe-audio', 'user-1')
    expect(error).toMatchObject({code: 503})
    expect(headers['Retry-After']).toBe('60')
  })
})

describe('the modes', () => {
  it('log: refuses nothing, and keeps the count in memory', async () => {
    process.env.RATE_LIMIT_MODE = 'log'
    process.env.API_RATE_LIMIT_PER_MIN_AUTHED = '2'
    ;(takeTokens as jest.Mock).mockResolvedValue(refusedBy('u:read:log-user'))
    const uid = 'log-user'
    expect((await call('me', uid)).passed).toBe(true)
    expect((await call('get-my-stars', uid)).passed).toBe(true)
    expect((await call('get-my-stars', uid)).passed).toBe(true)
    expect((await call('get-my-stars', uid)).error).toMatchObject({code: 429})
  })

  it('off: does not ask the store, and counts in memory as before', async () => {
    process.env.RATE_LIMIT_MODE = 'off'
    process.env.API_RATE_LIMIT_PER_MIN_AUTHED = '1'
    const uid = 'off-user'
    expect((await call('get-profiles', uid)).passed).toBe(true)
    expect((await call('get-profiles', uid)).error).toMatchObject({code: 429})
    // No limit in memory on this one, as before.
    expect((await call('me', uid)).passed).toBe(true)
    expect(takeTokens).not.toHaveBeenCalled()
  })

  it('off: still takes the paid quota, which has its own switch', async () => {
    process.env.RATE_LIMIT_MODE = 'off'
    await call('transcribe-audio', 'user-1')
    expect(assertQuota).toHaveBeenCalledWith('transcribe', {
      uid: 'user-1',
      address: '203.0.113.7',
    })
  })
})

describe('the paid quota of a route', () => {
  it('is taken after the limit by minute, with the account and the address group', async () => {
    await call('transcribe-audio', 'user-1', '2001:db8:1:2:aaaa::1')
    expect(assertQuota).toHaveBeenCalledWith('transcribe', {
      uid: 'user-1',
      address: '2001:db8:1:2::/64',
    })
  })

  it('is not taken by a call the limit by minute refused', async () => {
    ;(takeTokens as jest.Mock).mockResolvedValue(refusedBy('u:paid:user-1', 5))
    expect((await call('transcribe-audio', 'user-1')).error).toMatchObject({code: 429})
    expect(assertQuota).not.toHaveBeenCalled()
  })

  it('is not taken by a call with no account, which gets its 401', async () => {
    expect((await call('transcribe-audio')).error).toMatchObject({code: 401})
    expect(assertQuota).not.toHaveBeenCalled()
  })

  it('counts a visitor of the assistant by address', async () => {
    await call('ask-help')
    expect(assertQuota).toHaveBeenCalledWith('assistant', {uid: undefined, address: '203.0.113.7'})
  })

  it('is not taken on a route that has none', async () => {
    await call('me', 'user-1')
    expect(assertQuota).not.toHaveBeenCalled()
  })
})

/** The keys of the buckets the limiter asked for, at its `n`th question to the store. */
const keysAsked = (n = 0) =>
  ((takeTokens as jest.Mock).mock.calls[n][0] as {key: string}[]).map((b) => b.key)

describe('a member out of directory calls, reading their own record', () => {
  const oneOrNone = jest.fn()
  const outOfDirectory = () =>
    (takeTokens as jest.Mock)
      .mockResolvedValueOnce(refusedBy('u:directory:day:user-1', 1500, 58))
      .mockResolvedValue(ALLOWED)

  beforeEach(() => {
    oneOrNone.mockReset().mockResolvedValue({username: 'Nora'})
    ;(createSupabaseDirectClient as jest.Mock).mockReturnValue({oneOrNone})
  })

  it('still loads their own account: the call is counted as a read instead', async () => {
    outOfDirectory()
    const {passed} = await call('user/by-id/:id', 'user-1', undefined, {params: {id: 'user-1'}})
    expect(passed).toBe(true)
    expect(keysAsked(0)).toContain('u:directory:day:user-1')
    expect(keysAsked(1)).toEqual(['u:read:user-1', 'a:read:203.0.113.7'])
    // Known from the id: nothing was read from the database.
    expect(oneOrNone).not.toHaveBeenCalled()
  })

  it('still loads their own profile, asked for by username in any casing', async () => {
    outOfDirectory()
    const {passed} = await call('get-profile', 'user-1', undefined, {query: {username: 'nora'}})
    expect(passed).toBe(true)
    expect(keysAsked(1)).toEqual(['u:read:user-1', 'a:read:203.0.113.7'])
    expect(oneOrNone).toHaveBeenCalledTimes(1)
  })

  it("is refused for anybody else's record", async () => {
    outOfDirectory()
    const other = await call('user/by-id/:id', 'user-1', undefined, {params: {id: 'user-2'}})
    expect(other.error?.code).toBe(429)
    outOfDirectory()
    const profile = await call('get-profile', 'user-1', undefined, {query: {username: 'omar'}})
    expect(profile.error?.code).toBe(429)
    // One question to the store each: no second try.
    expect(takeTokens).toHaveBeenCalledTimes(2)
  })

  it('reads the username once for a flood of refused calls', async () => {
    ;(takeTokens as jest.Mock).mockResolvedValue(refusedBy('u:directory:user-1'))
    for (let i = 0; i < 5; i++) {
      await call('get-profile', 'user-1', undefined, {query: {username: `member-${i}`}})
    }
    expect(oneOrNone).toHaveBeenCalledTimes(1)
  })

  it('stays refused when the username cannot be read, and is refused as a read too if that is used up', async () => {
    outOfDirectory()
    oneOrNone.mockRejectedValue(new Error('down'))
    const unknown = await call('get-profile', 'user-1', undefined, {query: {username: 'nora'}})
    expect(unknown.error?.code).toBe(429)
    ;(takeTokens as jest.Mock)
      .mockReset()
      .mockResolvedValueOnce(refusedBy('u:directory:user-1'))
      .mockResolvedValue(refusedBy('u:read:user-1'))
    const own = await call('user/by-id/:id', 'user-1', undefined, {params: {id: 'user-1'}})
    expect(own.error?.code).toBe(429)
  })

  it('costs a call that passes nothing more: one question, no lookup', async () => {
    await call('get-profile', 'user-1', undefined, {query: {username: 'nora'}})
    expect(takeTokens).toHaveBeenCalledTimes(1)
    expect(oneOrNone).not.toHaveBeenCalled()
  })
})

describe('a call the web server signed', () => {
  const signed = (key: string) => ({headers: {[WEB_SERVER_KEY_HEADER]: key}})

  it("is counted in the web server's bucket, not by the address it left from", async () => {
    process.env.WEB_SERVER_KEY = 'the-key'
    await call('get-user-and-profile', undefined, '76.76.21.9', signed('the-key'))
    expect(keysAsked()).toEqual(['s:web'])
  })

  it('is recognised when the secret was stored with the newline of a shell', async () => {
    process.env.WEB_SERVER_KEY = 'the-key\n'
    await call('get-user-and-profile', undefined, '76.76.21.9', signed('the-key'))
    expect(keysAsked()).toEqual(['s:web'])
  })

  it('is counted by address with a wrong key, or when this API holds none', async () => {
    process.env.WEB_SERVER_KEY = 'the-key'
    await call('get-user-and-profile', undefined, '76.76.21.9', signed('another'))
    expect(keysAsked(0)).toEqual(['a:public:76.76.21.9'])

    delete process.env.WEB_SERVER_KEY
    await call('get-user-and-profile', undefined, '76.76.21.9', signed(''))
    expect(keysAsked(1)).toEqual(['a:public:76.76.21.9'])
  })

  it('does not lift the limits of a signed-in caller', async () => {
    process.env.WEB_SERVER_KEY = 'the-key'
    await call('get-notifications', 'user-1', undefined, signed('the-key'))
    expect(keysAsked()).toEqual(['u:read:user-1', 'a:read:203.0.113.7'])
  })
})

describe('a paid call that fails before its provider answers', () => {
  const TAKEN = [{key: 'q:transcribe:u:user-1', capacity: 5, refillPerSecond: 5 / 86400}]

  it('goes back to the quota when the request ends in an error', async () => {
    ;(assertQuota as jest.Mock).mockResolvedValue(TAKEN)
    const {res} = await call('transcribe-audio', 'user-1')
    await giveBackUnspentQuota(res)
    expect(giveBackQuota).toHaveBeenCalledWith(TAKEN)
    // Once: a second error on the same request gives nothing more.
    await giveBackUnspentQuota(res)
    expect(giveBackQuota).toHaveBeenCalledTimes(1)
  })

  it('keeps its place once the handler says the provider answered', async () => {
    ;(assertQuota as jest.Mock).mockResolvedValue(TAKEN)
    const {res, req} = await call('transcribe-audio', 'user-1')
    keepQuota(Object.assign(req, {res}))
    await giveBackUnspentQuota(res)
    expect(giveBackQuota).not.toHaveBeenCalled()
  })

  it('is not given back for the assistant, whose count is its stored questions', async () => {
    ;(assertQuota as jest.Mock).mockResolvedValue(TAKEN)
    const {res} = await call('ask-help')
    await giveBackUnspentQuota(res)
    expect(giveBackQuota).not.toHaveBeenCalled()
  })

  it('gives nothing back on a request that took no quota, and never throws', async () => {
    const {res} = await call('get-notifications', 'user-1')
    await giveBackUnspentQuota(res)
    expect(giveBackQuota).not.toHaveBeenCalled()
    ;(assertQuota as jest.Mock).mockResolvedValue(TAKEN)
    ;(giveBackQuota as jest.Mock).mockRejectedValue(new Error('down'))
    const paid = await call('transcribe-audio', 'user-1')
    await expect(giveBackUnspentQuota(paid.res)).resolves.toBeUndefined()
  })

  it('tolerates a handler called without a request', () => {
    expect(() => keepQuota(undefined)).not.toThrow()
    expect(() => keepQuota({} as any)).not.toThrow()
  })
})

describe('a check that timed out while its connection was opening', () => {
  it('lets the call through under the count in memory, and is not announced', async () => {
    ;(takeTokens as jest.Mock).mockResolvedValue({status: 'unavailable', reason: 'connecting'})
    const {passed} = await call('get-notifications', 'user-1')
    expect(passed).toBe(true)
    expect(sendDiscordMessage).not.toHaveBeenCalled()
  })
})

describe('the post to Discord about a store that does not answer', () => {
  beforeEach(() =>
    (takeTokens as jest.Mock).mockResolvedValue({status: 'unavailable', reason: 'timeout'}),
  )

  it('is not sent for one check with no answer', async () => {
    for (let i = 0; i < 5; i++)
      expect((await call('get-notifications', 'user-1')).passed).toBe(true)
    expect(sendDiscordMessage).not.toHaveBeenCalled()
  })

  it('is sent once the store is left alone, and once only', async () => {
    ;(storePaused as jest.Mock).mockReturnValue(true)
    for (let i = 0; i < 5; i++)
      expect((await call('get-notifications', 'user-1')).passed).toBe(true)
    expect(sendDiscordMessage).toHaveBeenCalledTimes(1)
    expect((sendDiscordMessage as jest.Mock).mock.calls[0]).toEqual([
      expect.stringContaining('three checks in a row'),
      'health',
    ])
  })
})

describe('tokens taken ahead', () => {
  it('are asked for on the check by class', async () => {
    await call('get-notifications', 'user-1')
    expect((takeTokens as jest.Mock).mock.calls[0][1]).toEqual({lease: true})
  })
})

describe('typedEndpoint, behind the limiter', () => {
  const run = async (name: APIPath, token?: string) => {
    const {res, req, passed} = await call(name, token)
    expect(passed).toBe(true)
    const handler = jest.fn().mockResolvedValue({ok: true})
    const next = jest.fn()
    Object.assign(res, {
      headersSent: false,
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    })
    // The header is gone: a second verification would find no credentials and answer 401.
    Object.assign(req, {query: {}, body: {}, params: {}, get: () => undefined})
    await typedEndpoint(name, handler as any)(req, res, next)
    return {handler, next}
  }

  it('uses the account the limiter verified, without verifying again', async () => {
    const {handler, next} = await run('get-notifications', 'user-1')
    expect(next).not.toHaveBeenCalled()
    expect(handler.mock.calls[0][1]).toMatchObject({uid: 'user-1'})
  })

  it('passes no account to a route open to all when the caller has none', async () => {
    const {handler} = await run('get-events')
    expect(handler.mock.calls[0][1]).toBeUndefined()
  })
})
