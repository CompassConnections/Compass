import {app} from 'api/app'
import {askHelp} from 'api/ask-help'
import {purgeProfileExtractions} from 'api/helpers/profile-extractions'
import {
  claimExtraction,
  llmExtractProfileEndpoint,
  readExtraction,
  storeExtraction,
} from 'api/llm-extract-profile'
import {pathWithPrefix} from 'common/api/utils'
import {Server} from 'http'
import {AddressInfo} from 'net'
import {CLASS_LIMITS, dailyBucket, PAID_QUOTAS} from 'shared/rate-limit/limits'
import {assertQuota, giveBackQuota, takeQuota} from 'shared/rate-limit/quotas'
import {purgeRateLimits, resetRateLimitMemory, takeTokens} from 'shared/rate-limit/store'

import {asAnon, getTestDb, resetDb, seedUser} from './helpers/db'

// Reached through an import of app.ts these tests never use, and Jest cannot parse its ESM dependencies.
jest.mock('jsdom', () => ({JSDOM: jest.fn()}))
jest.mock('firebase-admin', () => ({
  ...jest.requireActual('firebase-admin'),
  auth: jest.fn(() => ({
    // The token is the account.
    verifyIdToken: jest.fn(async (token: string) => ({user_id: token})),
  })),
}))
// The assistant's model and pages: no call leaves this machine.
jest.mock('shared/llm/gemini', () => ({
  callGemini: jest.fn(async () =>
    JSON.stringify({answered: true, answer: 'An answer.', sources: ['/help']}),
  ),
}))
jest.mock('api/helpers/assistant', () => ({
  ...jest.requireActual('api/helpers/assistant'),
  getAssistantPages: jest.fn(async () => ({'/help': 'Compass is free.'})),
}))
jest.mock('common/discord/core', () => ({
  ...jest.requireActual('common/discord/core'),
  sendDiscordMessage: jest.fn(),
}))

const pg = getTestDb()
/** `rate_limit_take` as the store calls it, on the main pool: one row. */
const take = (keys: string[], capacities: number[], refills: number[], costs = keys.map(() => 1)) =>
  pg.one<{allowed: boolean; retry_after_seconds: number; refused_key: string | null}>(
    `select * from rate_limit_take($1::text[], $2::float8[], $3::float8[], $4::float8[])`,
    [keys, capacities, refills, costs],
  )
const tokens = async (key: string) =>
  (await pg.oneOrNone<{tokens: number}>('select tokens from rate_limits where key = $1', [key]))
    ?.tokens

beforeEach(async () => {
  await resetDb()
  resetRateLimitMemory()
  delete process.env.RATE_LIMIT_MODE
  delete process.env.PAID_QUOTA_MODE
})

describe('rate_limit_take', () => {
  it('lets exactly 10 of 50 calls at once through a bucket of 10', async () => {
    const results = await Promise.all(
      Array.from({length: 50}, () => take(['t:burst'], [10], [0.0001])),
    )
    expect(results.filter((r) => r.allowed)).toHaveLength(10)
    expect(results.filter((r) => !r.allowed).every((r) => r.refused_key === 't:burst')).toBe(true)
    expect(await tokens('t:burst')).toBeCloseTo(0, 1)
  })

  it('does the same through the limiter and its pool of six connections', async () => {
    const bucket = {key: 't:pool', capacity: 10, refillPerSecond: 0.0001}
    const results = await Promise.all(
      Array.from({length: 50}, () => takeTokens([bucket], {timeoutMs: 10_000, remember: false})),
    )
    expect(results.filter((r) => r.status === 'allowed')).toHaveLength(10)
    expect(results.filter((r) => r.status === 'refused')).toHaveLength(40)
  })

  describe('rate_limit_lease, for tokens taken ahead', () => {
    const lease = (
      keys: string[],
      capacities: number[],
      wants: number[],
      costs = keys.map(() => 1),
      refills = keys.map(() => 0.0001),
    ) =>
      pg.one<{
        allowed: boolean
        retry_after_seconds: number
        refused_key: string | null
        granted: number[] | null
      }>(
        `select * from rate_limit_lease($1::text[], $2::float8[], $3::float8[], $4::float8[],
                                        $5::float8[], $6::float8)`,
        [keys, capacities, refills, costs, wants, 0.25],
      )

    it('gives what was asked from a full bucket, and takes it from the row', async () => {
      const row = await lease(['t:full'], [60], [12])
      expect(row).toMatchObject({allowed: true, granted: [12]})
      expect(await tokens('t:full')).toBeCloseTo(48, 1)
    })

    it('gives no more than a quarter of what the bucket holds, and never less than the cost', async () => {
      // 20 in the bucket: a quarter is 5.
      expect((await lease(['t:low'], [20], [12])).granted).toEqual([5])
      // 15 left: 3. Then 12: 3. Then 9: 2. Then 7: 1. Then the cost alone, down to nothing.
      const given: number[] = []
      for (let i = 0; i < 12; i++) {
        const row = await lease(['t:low'], [20], [12])
        if (row.allowed) given.push(row.granted![0])
      }
      expect(given).toEqual([3, 3, 2, 1, 1, 1, 1, 1, 1, 1])
      expect(await tokens('t:low')).toBeCloseTo(0, 1)
    })

    it('answers each bucket in the order it was named, whatever the order of the keys', async () => {
      const row = await lease(['t:z', 't:a', 't:m'], [100, 8, 40], [10, 5, 1])
      expect(row.granted).toEqual([10, 2, 1])
      expect(await tokens('t:z')).toBeCloseTo(90, 1)
      expect(await tokens('t:a')).toBeCloseTo(6, 1)
      expect(await tokens('t:m')).toBeCloseTo(39, 1)
    })

    it('takes nothing from any bucket when one is short of the cost', async () => {
      await take(['t:empty'], [1], [0.0001])
      const row = await lease(['t:empty', 't:other'], [1, 60], [1, 12])
      expect(row).toMatchObject({allowed: false, refused_key: 't:empty', granted: null})
      expect(row.retry_after_seconds).toBeGreaterThan(1000)
      expect(await tokens('t:other')).toBe(60)
    })

    it('ten instances asking at once never take more than the bucket held, and none is refused', async () => {
      const rows = await Promise.all(Array.from({length: 10}, () => lease(['t:ten'], [60], [12])))
      expect(rows.every((row) => row.allowed)).toBe(true)
      const taken = rows.reduce((sum, row) => sum + row.granted![0], 0)
      expect(taken).toBeLessThanOrEqual(60)
      expect(await tokens('t:ten')).toBeCloseTo(60 - taken, 1)
      // The bucket still holds something for an eleventh.
      expect(await tokens('t:ten')).toBeGreaterThanOrEqual(1)
    })

    it('is closed to the anon role, like rate_limit_take', async () => {
      await expect(
        asAnon((tx) =>
          tx.one(
            `select * from rate_limit_lease(array['t:anon'], array[5.0]::float8[],
               array[1.0]::float8[], array[1.0]::float8[], array[5.0]::float8[], 0.25)`,
          ),
        ),
      ).rejects.toThrow(/permission denied/)
    })
  })

  describe('the limiter, taking tokens ahead', () => {
    // A fifth of the bucket is 12, and it refills fast enough for 12 to be asked ahead.
    const bucket = {key: 't:ahead', capacity: 60, refillPerSecond: 0.05}
    const ahead = () => takeTokens([bucket], {lease: true, remember: false, timeoutMs: 10_000})

    it('asks the store once for the first twelve calls', async () => {
      for (let i = 0; i < 12; i++) expect((await ahead()).status).toBe('allowed')
      // One question took twelve: the row says 48, and nothing has been asked since.
      expect(await tokens('t:ahead')).toBeCloseTo(48, 0)
    })

    it('lets exactly 60 calls through a bucket of 60, a hundred of them at once', async () => {
      const results = await Promise.all(Array.from({length: 100}, ahead))
      let allowed = results.filter((r) => r.status === 'allowed').length
      expect(allowed).toBeLessThanOrEqual(60)
      // What the calls refused at once left held here is still good, and no more than that.
      while ((await ahead()).status === 'allowed') allowed++
      expect(allowed).toBe(60)
      expect(await tokens('t:ahead')).toBeLessThan(1)
    })

    it('gives a page load its calls with one question', async () => {
      const results = await Promise.all(Array.from({length: 12}, ahead))
      expect(results.every((r) => r.status === 'allowed')).toBe(true)
      expect(await tokens('t:ahead')).toBeCloseTo(48, 0)
    })
  })

  it('does not deadlock when calls name the same buckets in different orders', async () => {
    const results = await Promise.all(
      Array.from({length: 40}, (_, i) =>
        i % 2
          ? take(['t:x', 't:y', 't:z'], [100, 100, 100], [1, 1, 1])
          : take(['t:z', 't:y', 't:x'], [100, 100, 100], [1, 1, 1]),
      ),
    )
    expect(results.every((r) => r.allowed)).toBe(true)
    expect(await tokens('t:y')).toBeCloseTo(60, 0)
  })

  it('takes from no bucket when one of them refuses', async () => {
    await take(['t:small'], [1], [0.0001])
    const result = await take(['t:big', 't:small'], [5, 1], [0.0001, 0.0001])
    expect(result.allowed).toBe(false)
    expect(result.refused_key).toBe('t:small')
    // Created full, and left full.
    expect(await tokens('t:big')).toBe(5)
  })

  it('says how long until the bucket holds its cost again', async () => {
    await take(['t:wait'], [1], [0.1])
    const result = await take(['t:wait'], [1], [0.1])
    expect(result.allowed).toBe(false)
    expect(result.retry_after_seconds).toBeGreaterThan(9)
    expect(result.retry_after_seconds).toBeLessThanOrEqual(10)
  })

  it('names the bucket with the longest wait', async () => {
    await take(['t:fast', 't:slow'], [1, 1], [1, 0.001])
    const result = await take(['t:fast', 't:slow'], [1, 1], [1, 0.001])
    expect(result.refused_key).toBe('t:slow')
    expect(result.retry_after_seconds).toBeGreaterThan(900)
  })

  it('refills with time, and never past the capacity', async () => {
    for (let i = 0; i < 3; i++) await take(['t:refill'], [3], [1])
    expect((await take(['t:refill'], [3], [1])).allowed).toBe(false)

    // Two seconds ago: two tokens are back.
    await pg.none(
      `update rate_limits set updated_at = now() - interval '2 seconds', tokens = 0 where key = 't:refill'`,
    )
    expect((await take(['t:refill'], [3], [1])).allowed).toBe(true)
    expect((await take(['t:refill'], [3], [1])).allowed).toBe(true)
    expect((await take(['t:refill'], [3], [1])).allowed).toBe(false)

    // A day ago: full, and not fuller.
    await pg.none(
      `update rate_limits set updated_at = now() - interval '1 day' where key = 't:refill'`,
    )
    await take(['t:refill'], [3], [1])
    expect(await tokens('t:refill')).toBeCloseTo(2, 1)
  })

  it('applies a limit lowered since the row was written', async () => {
    await take(['t:lowered'], [100], [0.0001])
    await take(['t:lowered'], [2], [0.0001])
    expect(await tokens('t:lowered')).toBeCloseTo(1, 1)
  })

  it('gives a cost back when it is negative, and never holds more than the capacity', async () => {
    // What `giveBackTokens` sends for a paid call that failed before its provider answered.
    await take(['t:back'], [5], [0.0001])
    await take(['t:back'], [5], [0.0001])
    expect(await tokens('t:back')).toBeCloseTo(3, 1)
    expect((await take(['t:back'], [5], [0.0001], [-1])).allowed).toBe(true)
    expect(await tokens('t:back')).toBeCloseTo(4, 1)

    // Given back to a bucket that is full: the next call counts from the capacity, not above it.
    await take(['t:full'], [5], [0.0001], [-1])
    await take(['t:full'], [5], [0.0001], [-1])
    await take(['t:full'], [5], [0.0001])
    expect(await tokens('t:full')).toBeCloseTo(4, 1)
  })

  it('takes the cost it is given', async () => {
    expect((await take(['t:cost'], [10], [0.0001], [7])).allowed).toBe(true)
    expect((await take(['t:cost'], [10], [0.0001], [7])).allowed).toBe(false)
    expect(await tokens('t:cost')).toBeCloseTo(3, 1)
  })

  it('cannot be read or called with the anon key', async () => {
    await take(['t:private'], [1], [1])
    await expect(asAnon((tx) => tx.manyOrNone('select * from rate_limits'))).rejects.toMatchObject({
      code: '42501',
    })
    await expect(
      asAnon((tx) =>
        tx.one(
          `select * from rate_limit_take(array['t:anon'], array[1.0], array[1.0], array[1.0])`,
        ),
      ),
    ).rejects.toMatchObject({code: '42501'})
  })

  it('is unlogged, as the plan chose', async () => {
    const {relpersistence} = await pg.one(
      `select relpersistence from pg_class where relname = 'rate_limits'`,
    )
    expect(relpersistence).toBe('u')
  })
})

describe('the daily deletion', () => {
  it('deletes the buckets nobody took from for two days, and keeps the rest', async () => {
    await take(['t:old', 't:recent'], [5, 5], [1, 1])
    await pg.none(
      `update rate_limits set updated_at = now() - interval '49 hours' where key = 't:old'`,
    )
    expect(await purgeRateLimits(pg)).toBe(1)
    expect(await tokens('t:old')).toBeUndefined()
    expect(await tokens('t:recent')).toBe(4)
  })

  it('deletes the profile extractions older than a day', async () => {
    await claimExtraction('old-key', 'someone')
    await claimExtraction('new-key', 'someone')
    await pg.none(
      `update profile_extractions set created_time = now() - interval '25 hours' where cache_key = 'old-key'`,
    )
    expect(await purgeProfileExtractions(pg)).toBe(1)
    expect(
      await pg.map('select cache_key from profile_extractions', [], (r) => r.cache_key),
    ).toEqual(['new-key'])
  })
})

describe('the paid quotas', () => {
  const ADDRESS = '203.0.113.7'

  it('count an account with no users row by address: a second account does not start over', async () => {
    const {newPerAddress} = PAID_QUOTAS.transcribe
    for (let i = 0; i < newPerAddress; i++) {
      // A new throwaway account each time, as an abuser would.
      expect(
        await takeQuota('transcribe', {uid: `throwaway-${i}`, address: ADDRESS}),
      ).toMatchObject({ok: true})
    }
    resetRateLimitMemory()
    const refused = await takeQuota('transcribe', {uid: 'throwaway-next', address: ADDRESS})
    expect(refused).toMatchObject({ok: false, reason: 'own'})

    // Another address has its own count, and a member theirs.
    expect(
      await takeQuota('transcribe', {uid: 'throwaway-x', address: '198.51.100.9'}),
    ).toMatchObject({ok: true})
    await seedUser('member')
    expect(await takeQuota('transcribe', {uid: 'member', address: ADDRESS})).toMatchObject({
      ok: true,
    })
    expect(await tokens('q:transcribe:u:member')).toBeCloseTo(
      PAID_QUOTAS.transcribe.memberPerAccount - 1,
      1,
    )
  })

  it('stop new accounts at their ceiling whatever their addresses, and leave members theirs', async () => {
    const {ceilingNew} = PAID_QUOTAS.transcribe
    let allowed = 0
    for (let i = 0; i < ceilingNew + 3; i++) {
      const result = await takeQuota('transcribe', {uid: `bot-${i}`, address: `198.51.100.${i}`})
      if (result.ok) allowed++
      else expect(result).toMatchObject({reason: 'ceiling'})
    }
    expect(allowed).toBe(ceilingNew)

    await seedUser('member')
    expect(await takeQuota('transcribe', {uid: 'member', address: ADDRESS})).toMatchObject({
      ok: true,
    })
  })

  it("take nothing from the ceiling for a call the caller's own quota refused", async () => {
    const {newPerAddress, ceilingNew} = PAID_QUOTAS.extract
    for (let i = 0; i < newPerAddress + 2; i++) {
      resetRateLimitMemory()
      await takeQuota('extract', {uid: 'no-profile', address: ADDRESS})
    }
    expect(await tokens('g:extract:new')).toBeCloseTo(ceilingNew - newPerAddress, 1)
  })
})

describe('a paid call given back', () => {
  it("returns to the member's quota and to the ceiling, and lifts a refusal at once", async () => {
    await seedUser('member')
    const caller = {uid: 'member', address: '203.0.113.7'}
    const {memberPerAccount, ceilingMembers} = PAID_QUOTAS.transcribe
    let last = await assertQuota('transcribe', caller)
    for (let i = 1; i < memberPerAccount; i++) last = await assertQuota('transcribe', caller)
    await expect(assertQuota('transcribe', caller)).rejects.toMatchObject({code: 429})

    // The last recording never reached the provider.
    await giveBackQuota(last)
    expect(await tokens('q:transcribe:u:member')).toBeCloseTo(1, 1)
    expect(await tokens('g:transcribe:members')).toBeCloseTo(
      ceilingMembers - memberPerAccount + 1,
      1,
    )
    // Not refused from the memory of the refusal above.
    await expect(assertQuota('transcribe', caller)).resolves.toHaveLength(2)
  })
})

describe('the assistant, asked by an account with no users row', () => {
  const req = {headers: {'x-forwarded-for': '203.0.113.7'}, socket: {}} as any
  const props = {question: 'Is Compass free?', page: 'help' as const, locale: 'en'}

  it('stores the question under no account, where it used to fail on the key to users', async () => {
    await expect(askHelp(props, {uid: 'no-profile'} as any, req)).resolves.toMatchObject({
      answered: true,
    })
    expect(await pg.one('select user_id, ip from assistant_questions')).toEqual({
      user_id: null,
      ip: '203.0.113.7',
    })
  })

  it('holds it to the hourly limit of a visitor, by address', async () => {
    for (let i = 0; i < 5; i++) await askHelp(props, {uid: `no-profile-${i}`} as any, req)
    await expect(askHelp(props, {uid: 'no-profile-next'} as any, req)).rejects.toMatchObject({
      code: 429,
    })
    expect(await pg.one('select count(*)::int as n from assistant_questions')).toEqual({n: 5})
  })

  it('still stores a member under their account', async () => {
    await seedUser('member')
    await askHelp(props, {uid: 'member'} as any, req)
    expect(await pg.one('select user_id from assistant_questions')).toEqual({user_id: 'member'})
  })
})

describe('the state of a profile extraction', () => {
  it('is claimed by one of two requests at once', async () => {
    const claims = await Promise.all(
      Array.from({length: 8}, () => claimExtraction('key-1', 'someone')),
    )
    expect(claims.filter((c) => c === true)).toHaveLength(1)
    expect(claims.filter((c) => c === false)).toHaveLength(7)
    expect(await readExtraction('key-1')).toBe('pending')
  })

  it('answers the result once stored, to any reader', async () => {
    expect(await readExtraction('key-2')).toBe('none')
    await claimExtraction('key-2', 'someone')
    await storeExtraction('key-2', 'someone', {profile: {city: 'Paris'}, status: 'success'})
    expect(await readExtraction('key-2')).toEqual({profile: {city: 'Paris'}, status: 'success'})
    // Not started again while the result is kept.
    expect(await claimExtraction('key-2', 'someone')).toBe(false)
  })

  it('forgets a failure after a minute, a stuck extraction after ten, a result after a day', async () => {
    const age = (key: string, interval: string) =>
      pg.none(
        `update profile_extractions set updated_time = now() - $2::interval where cache_key = $1`,
        [key, interval],
      )
    await claimExtraction('failed', 'someone')
    await storeExtraction('failed', 'someone', {profile: {}, status: 'error', error: 'No page'})
    expect(await readExtraction('failed')).toMatchObject({status: 'error', error: 'No page'})
    await age('failed', '61 seconds')
    expect(await readExtraction('failed')).toBe('none')
    expect(await claimExtraction('failed', 'someone')).toBe(true)

    await claimExtraction('stuck', 'someone')
    await age('stuck', '9 minutes')
    expect(await readExtraction('stuck')).toBe('pending')
    await age('stuck', '11 minutes')
    expect(await readExtraction('stuck')).toBe('none')

    await claimExtraction('done', 'someone')
    await storeExtraction('done', 'someone', {profile: {}, status: 'success'})
    await age('done', '23 hours')
    expect(await readExtraction('done')).toMatchObject({status: 'success'})
    await age('done', '25 hours')
    expect(await readExtraction('done')).toBe('none')
  })

  it('cannot be read with the anon key', async () => {
    await claimExtraction('private', 'someone')
    await expect(
      asAnon((tx) => tx.manyOrNone('select * from profile_extractions')),
    ).rejects.toMatchObject({code: '42501'})
  })
})

describe('the extraction endpoint and the quota of the day', () => {
  const req = {headers: {'x-forwarded-for': '203.0.113.7'}, socket: {}} as any
  const extract = (content: string) =>
    llmExtractProfileEndpoint({content, locale: 'en'}, {uid: 'member'} as any, req) as Promise<any>
  /** Asks again until the extraction started in the background has stored its result. */
  const finished = async (content: string) => {
    for (let i = 0; i < 100; i++) {
      const answer = await extract(content)
      if (answer.status !== 'pending') return answer
      await new Promise((resolve) => setTimeout(resolve, 50))
    }
    throw new Error('The extraction did not finish')
  }
  const QUOTA = 'q:extract:u:member'

  it('takes one from the quota to start, and nothing for the polls or the stored result', async () => {
    await seedUser('member')
    expect(await extract('I live in Paris and I like climbing.')).toEqual({
      profile: {},
      status: 'pending',
    })
    expect(await tokens(QUOTA)).toBeCloseTo(PAID_QUOTAS.extract.memberPerAccount - 1, 1)

    const result = await finished('I live in Paris and I like climbing.')
    expect(['success', 'error']).toContain(result.status)
    // Asked again: the same stored answer.
    expect(await extract('I live in Paris and I like climbing.')).toEqual(result)
    expect(await tokens(QUOTA)).toBeCloseTo(PAID_QUOTAS.extract.memberPerAccount - 1, 1)
  })

  it('gives the import back when the link cannot be read: nothing reached the model', async () => {
    await seedUser('member')
    const url = 'https://no-such-host.invalid/me'
    const fromLink = () =>
      llmExtractProfileEndpoint({url, locale: 'en'}, {uid: 'member'} as any, req) as Promise<any>
    expect(await fromLink()).toEqual({profile: {}, status: 'pending'})

    let answer = await fromLink()
    for (let i = 0; i < 100 && answer.status === 'pending'; i++) {
      await new Promise((resolve) => setTimeout(resolve, 50))
      answer = await fromLink()
    }
    expect(answer.status).toBe('error')
    // The sentence written for the member rides along, and the day's quota is whole again.
    expect(typeof answer.error).toBe('string')
    expect(await tokens(QUOTA)).toBeCloseTo(PAID_QUOTAS.extract.memberPerAccount, 1)
  })

  it('refuses a new extraction past the quota, with the code the form reads, and starts nothing', async () => {
    await seedUser('member')
    await takeQuota('extract', {uid: 'member', address: '203.0.113.7'})
    await pg.none(`update rate_limits set tokens = 0 where key = $1`, [QUOTA])

    await expect(extract('Another text about me.')).rejects.toMatchObject({
      code: 429,
      details: {context: 'quota-own', quota: 'extract'},
    })
    expect(await pg.one('select count(*)::int as n from profile_extractions')).toEqual({n: 0})
  })
})

describe('over HTTP', () => {
  let server: Server
  const url = (path: string) =>
    `http://127.0.0.1:${(server.address() as AddressInfo).port}${pathWithPrefix(('/' + path) as any)}`
  /** A GET as Cloud Run would hand it over: the caller's address is the last X-Forwarded-For entry. */
  const get = (path: string, address: string, token?: string) =>
    fetch(url(path), {
      headers: {
        'x-forwarded-for': `10.9.9.9, ${address}`,
        origin: 'https://www.compassmeet.com',
        ...(token ? {authorization: `Bearer ${token}`} : {}),
      },
    })

  beforeAll(async () => {
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => resolve())
    })
  })
  afterAll(() => new Promise((resolve) => server.close(() => resolve(undefined))))

  it('refuses the call past the limit with a 429 a browser can read, and the old headers', async () => {
    const {burst} = CLASS_LIMITS.public
    const statuses: number[] = []
    for (let i = 0; i < burst; i++)
      statuses.push((await get('app-versions', '203.0.113.50')).status)
    expect(statuses.every((s) => s === 200)).toBe(true)

    const refused = await get('app-versions', '203.0.113.50')
    expect(refused.status).toBe(429)
    expect(refused.headers.get('access-control-allow-origin')).toBe('*')
    expect(Number(refused.headers.get('retry-after'))).toBeGreaterThanOrEqual(1)
    expect(refused.headers.get('x-ratelimit-limit')).toBe(String(burst))
    expect(refused.headers.get('x-ratelimit-remaining')).toBe('0')
    expect(await refused.json()).toMatchObject({
      error: {code: 429, message: 'Too Many Requests: rate limit exceeded.'},
    })

    // Another address is not held back by the first, and the health check never is.
    expect((await get('app-versions', '203.0.113.51')).status).toBe(200)
    expect((await get('health', '203.0.113.50')).status).toBe(200)
  })

  it('counts whatever the client wrote in X-Forwarded-For as nothing: only the last entry', async () => {
    const {burst} = CLASS_LIMITS.public
    for (let i = 0; i < burst; i++) {
      // A new made-up address on the left each time.
      await fetch(url('app-versions'), {headers: {'x-forwarded-for': `1.2.3.${i}, 203.0.113.60`}})
    }
    const refused = await fetch(url('app-versions'), {
      headers: {'x-forwarded-for': '9.9.9.9, 203.0.113.60'},
    })
    expect(refused.status).toBe(429)
  })

  it('limits a route that had no limit before, by account', async () => {
    await seedUser('member')
    const {burst, perMinute} = CLASS_LIMITS.read
    // The bucket refills while it is being emptied (4 calls a second at 240 a minute), so the call
    // right after `burst` is not always the refused one: on a slow machine a few more pass. What is
    // checked is that the account passes its burst, and no more than the time spent gave back.
    const start = Date.now()
    let passed = 0
    // A new address each time: it is the account that runs out.
    while ((await get('me', `198.51.100.${passed % 250}`, 'member')).status === 200) {
      passed++
      if (passed > burst * 3) break
    }
    const refilled = Math.ceil(((Date.now() - start) / 1000) * (perMinute / 60))
    expect(passed).toBeGreaterThanOrEqual(burst)
    expect(passed).toBeLessThanOrEqual(burst + refilled)
  })

  it("lets a member out of directory calls load their own account, and nobody else's", async () => {
    await seedUser('member')
    await seedUser('other')
    // The day's directory calls are used up.
    expect((await get('user/by-id/other', '203.0.113.90', 'member')).status).toBe(200)
    await pg.none(`update rate_limits set tokens = 0 where key = 'u:directory:day:member'`)
    resetRateLimitMemory()

    expect((await get('user/by-id/other', '203.0.113.90', 'member')).status).toBe(429)
    // What the app asks on every page load: the member's own record, by id and by username.
    expect((await get('user/by-id/member', '203.0.113.90', 'member')).status).toBe(200)
    const {username} = await pg.one<{username: string}>(
      `select username from users where id = 'member'`,
    )
    const own = await get(
      `get-profile?username=${username.toUpperCase()}`,
      '203.0.113.90',
      'member',
    )
    expect(own.status).not.toBe(429)
    expect(await tokens('u:read:member')).toBeLessThan(CLASS_LIMITS.read.burst)
  })

  it("counts the web server's calls in a bucket of their own when they carry its key", async () => {
    process.env.WEB_SERVER_KEY = 'integration-key'
    try {
      const {burst} = CLASS_LIMITS.public
      const signed = () =>
        fetch(url('app-versions'), {
          headers: {
            'x-forwarded-for': '10.9.9.9, 76.76.21.9',
            'x-compass-server-key': 'integration-key',
          },
        })
      // More than one visitor's burst, all from one Vercel address.
      for (let i = 0; i < burst + 5; i++) expect((await signed()).status).toBe(200)
      expect(await tokens('a:public:76.76.21.9')).toBeUndefined()
      expect(await tokens('s:web')).toBeLessThan(600)

      // A wrong key is a visitor like any other.
      const unsigned = await fetch(url('app-versions'), {
        headers: {'x-forwarded-for': '10.9.9.9, 76.76.21.9', 'x-compass-server-key': 'guess'},
      })
      expect(unsigned.status).toBe(200)
      expect(await tokens('a:public:76.76.21.9')).toBeDefined()
    } finally {
      delete process.env.WEB_SERVER_KEY
    }
  })

  it('refuses nothing in log mode', async () => {
    process.env.RATE_LIMIT_MODE = 'log'
    const {burst} = CLASS_LIMITS.public
    const statuses: number[] = []
    for (let i = 0; i < burst + 5; i++) {
      statuses.push((await get('app-versions', '203.0.113.70')).status)
    }
    expect(statuses.every((s) => s === 200)).toBe(true)
  })

  describe('when the table and the function are not there', () => {
    // The API deployed against a database the migration has not reached.
    beforeEach(async () => {
      await pg.none('alter function rate_limit_take rename to rate_limit_take_absent')
      await pg.none('alter table rate_limits rename to rate_limits_absent')
    })
    afterEach(async () => {
      await pg.none('alter table rate_limits_absent rename to rate_limits')
      await pg.none('alter function rate_limit_take_absent rename to rate_limit_take')
    })

    it('says so without throwing, then stops asking', async () => {
      const bucket = dailyBucket('t:absent', 5)
      expect(await takeTokens([bucket])).toEqual({status: 'unavailable', reason: 'missing'})
      expect(await takeTokens([bucket])).toEqual({status: 'unavailable', reason: 'paused'})
    })

    it('still serves every class of route but the paid one', async () => {
      await seedUser('member')
      expect((await get('app-versions', '203.0.113.80')).status).toBe(200)
      expect((await get('get-my-stars', '203.0.113.80', 'member')).status).toBe(200)
      expect((await get('me', '203.0.113.80', 'member')).status).toBe(200)
      expect((await get('health', '203.0.113.80')).status).toBe(200)
    })

    it('refuses a paid call with a 503, before reading its body', async () => {
      await seedUser('member')
      const response = await fetch(url('transcribe-audio'), {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-forwarded-for': '203.0.113.80',
          authorization: 'Bearer member',
        },
        // Not even JSON: the refusal comes first.
        body: 'not json',
      })
      expect(response.status).toBe(503)
      expect(response.headers.get('retry-after')).toBe('60')
    })

    it('lets a paid call reach its handler when the quotas are in log mode', async () => {
      process.env.PAID_QUOTA_MODE = 'log'
      await seedUser('member')
      const response = await fetch(url('transcribe-audio'), {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-forwarded-for': '203.0.113.80',
          authorization: 'Bearer member',
        },
        body: '{}',
      })
      // Past the limiter: refused by the validation of an empty body.
      expect(response.status).toBe(422)
    })
  })
})
