import {
  GEODB_MAX_TRIES,
  geodbFetch,
  getLocationText,
  isUnitedStates,
  normalizeCountry,
  UNITED_STATES,
} from 'common/geodb'
import {ProfileRow} from 'common/profiles/profile'

describe('geodbFetch', () => {
  const answer = (status: number, body: unknown = {}) =>
    ({ok: status < 400, status, json: async () => body, text: async () => ''}) as Response

  let fetchMock: jest.Mock
  const realFetch = global.fetch
  const realKey = process.env.GEODB_API_KEY

  beforeEach(() => {
    jest.useFakeTimers()
    process.env.GEODB_API_KEY = 'test-key'
    fetchMock = jest.fn()
    global.fetch = fetchMock
  })

  afterEach(() => {
    jest.useRealTimers()
    global.fetch = realFetch
    if (realKey === undefined) delete process.env.GEODB_API_KEY
    else process.env.GEODB_API_KEY = realKey
  })

  it('asks again after a 429, and returns the answer that comes', async () => {
    fetchMock.mockResolvedValueOnce(answer(429)).mockResolvedValueOnce(answer(200, {data: []}))

    const result = geodbFetch('/cities?namePrefix=Par')
    await jest.advanceTimersByTimeAsync(1100)

    await expect(result).resolves.toEqual({status: 'success', data: {data: []}})
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('waits twice as long before each new try', async () => {
    fetchMock.mockResolvedValue(answer(429))

    const result = geodbFetch('/cities?namePrefix=Par')
    await jest.advanceTimersByTimeAsync(1099)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await jest.advanceTimersByTimeAsync(1)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    await jest.advanceTimersByTimeAsync(2199)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    await jest.advanceTimersByTimeAsync(1)
    expect(fetchMock).toHaveBeenCalledTimes(3)
    await result
  })

  it('gives up when every try is refused, where it used to ask forever', async () => {
    fetchMock.mockResolvedValue(answer(429))

    const result = geodbFetch('/cities?namePrefix=Par')
    await jest.advanceTimersByTimeAsync(60_000)

    await expect(result).resolves.toMatchObject({status: 'failure'})
    expect(fetchMock).toHaveBeenCalledTimes(GEODB_MAX_TRIES)
  })

  it('does not ask again after another error', async () => {
    fetchMock.mockResolvedValue(answer(500))

    await expect(geodbFetch('/cities?namePrefix=Par')).resolves.toMatchObject({status: 'failure'})
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})

describe('normalizeCountry', () => {
  it.each([
    'United States',
    'United States of America',
    'the United States of America',
    'USA',
    'U.S.A.',
    'US',
    'U.S.',
    'America',
    '  usa  ',
    'united states of america',
  ])('collapses %p onto the canonical name', (country) => {
    expect(normalizeCountry(country)).toBe(UNITED_STATES)
    expect(isUnitedStates(country)).toBe(true)
  })

  it.each(['Belgium', 'France', 'Mexico', 'Australia', 'United Kingdom', 'United Arab Emirates'])(
    'leaves %p untouched',
    (country) => {
      expect(normalizeCountry(country)).toBe(country)
      expect(isUnitedStates(country)).toBe(false)
    },
  )

  it('passes null and undefined through', () => {
    expect(normalizeCountry(null)).toBeNull()
    expect(normalizeCountry(undefined)).toBeUndefined()
  })
})

describe('getLocationText', () => {
  const profile = (fields: Partial<ProfileRow>) => fields as ProfileRow

  it('still abbreviates the US for display', () => {
    expect(
      getLocationText(profile({city: 'Austin', region_code: 'TX', country: UNITED_STATES})),
    ).toBe('Austin, TX, USA')
  })

  it('recognizes the US whichever synonym was stored', () => {
    expect(getLocationText(profile({city: 'Austin', region_code: 'TX', country: 'USA'}))).toBe(
      'Austin, TX, USA',
    )
  })
})
