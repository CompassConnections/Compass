jest.mock('common/geodb', () => ({
  ...jest.requireActual('common/geodb'),
  geodbFetch: jest.fn(),
}))
jest.mock('shared/rate-limit/store', () => ({
  ...jest.requireActual('shared/rate-limit/store'),
  takeTokens: jest.fn(),
}))

import {GEODB_BUSY, pacedGeodbFetch} from 'api/helpers/geodb'
import {searchLocationEndpoint} from 'api/search-location'
import {searchNearCity} from 'api/search-near-city'
import {geodbFetch} from 'common/geodb'
import {GEODB_MAX_WAIT_MS} from 'shared/rate-limit/limits'
import {takeTokens} from 'shared/rate-limit/store'

const ALLOWED = {status: 'allowed'}
const wait = (seconds: number) => ({
  status: 'refused',
  bucket: {key: 'g:geodb:pace', capacity: 1, refillPerSecond: 1},
  retryAfterSeconds: seconds,
  remembered: false,
})
const FOUND = {status: 'success', data: {data: []}}

beforeEach(() => {
  jest.useFakeTimers()
  delete process.env.PAID_QUOTA_MODE
  ;(geodbFetch as jest.Mock).mockResolvedValue(FOUND)
  ;(takeTokens as jest.Mock).mockResolvedValue(ALLOWED)
})
afterEach(() => jest.useRealTimers())

describe("a lookup's turn", () => {
  it('goes at once when the turn is free, taking the one token of the site', async () => {
    await expect(pacedGeodbFetch('/cities?namePrefix=Par')).resolves.toBe(FOUND)
    const [buckets, opts] = (takeTokens as jest.Mock).mock.calls[0]
    expect(buckets).toEqual([{key: 'g:geodb:pace', capacity: 1, refillPerSecond: 1000 / 1100}])
    // The wait is under a second: it must not be remembered as a refusal for a minute.
    expect(opts).toEqual({remember: false})
  })

  it('waits for the next token, then goes', async () => {
    ;(takeTokens as jest.Mock).mockResolvedValueOnce(wait(0.7)).mockResolvedValueOnce(ALLOWED)
    const result = pacedGeodbFetch('/cities?namePrefix=Par')
    await jest.advanceTimersByTimeAsync(699)
    expect(geodbFetch).not.toHaveBeenCalled()
    await jest.advanceTimersByTimeAsync(1)
    await expect(result).resolves.toBe(FOUND)
    expect(geodbFetch).toHaveBeenCalledTimes(1)
  })

  it('gives up when the turn does not come in time, without asking the provider', async () => {
    ;(takeTokens as jest.Mock).mockResolvedValue(wait(1))
    const result = pacedGeodbFetch('/cities?namePrefix=Par')
    await jest.advanceTimersByTimeAsync(GEODB_MAX_WAIT_MS + 1000)
    await expect(result).resolves.toEqual({status: 'failure', data: GEODB_BUSY})
    expect(geodbFetch).not.toHaveBeenCalled()
    // It asked a few times, a second apart, and stopped.
    expect((takeTokens as jest.Mock).mock.calls.length).toBeLessThanOrEqual(4)
  })

  it('goes ahead when the store cannot be asked: the provider bills nothing', async () => {
    ;(takeTokens as jest.Mock).mockResolvedValue({status: 'unavailable', reason: 'error'})
    await expect(pacedGeodbFetch('/cities?namePrefix=Par')).resolves.toBe(FOUND)
  })

  it('does not wait when the quotas are off', async () => {
    process.env.PAID_QUOTA_MODE = 'off'
    await pacedGeodbFetch('/cities?namePrefix=Par')
    expect(takeTokens).not.toHaveBeenCalled()
  })

  it('goes after the wait in log mode, where nothing is refused', async () => {
    process.env.PAID_QUOTA_MODE = 'log'
    ;(takeTokens as jest.Mock).mockResolvedValue(wait(5))
    await expect(pacedGeodbFetch('/cities?namePrefix=Par')).resolves.toBe(FOUND)
  })
})

describe('the two search routes', () => {
  beforeEach(() => (takeTokens as jest.Mock).mockResolvedValue(wait(5)))

  it('tell a member to try again when the city search did not get its turn', async () => {
    await expect(
      searchLocationEndpoint({term: 'Paris', limit: 8}, {uid: 'u'} as any, {} as any),
    ).rejects.toMatchObject({code: 429, message: 'Too many searches, try again in a minute.'})
  })

  it('tell the same for the search of nearby cities', async () => {
    await expect(
      searchNearCity({cityId: '123', radius: 50}, {uid: 'u'} as any, {} as any),
    ).rejects.toMatchObject({code: 429})
  })
})
