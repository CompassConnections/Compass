import {citySearchLimitMessage} from 'web/components/search-location'

// What the city box says when a search was refused for coming too often. The wait comes from the
// API: a minute for the limit by minute, up to most of an hour for the quota of the day.
describe('citySearchLimitMessage', () => {
  const t = (_key: string, fallback: string, values?: Record<string, unknown>) =>
    fallback.replace('{count}', String(values?.count))

  it('says a minute when the API gave no wait, or a short one', () => {
    const minute = 'Too many searches, try again in a minute.'
    expect(citySearchLimitMessage(undefined, t)).toBe(minute)
    expect(citySearchLimitMessage(12, t)).toBe(minute)
    expect(citySearchLimitMessage(60, t)).toBe(minute)
  })

  it('says the minutes of a quota of the day: 30 a day is one search every 48 minutes', () => {
    expect(citySearchLimitMessage(48 * 60, t)).toBe(
      'Too many searches, try again in about 48 minutes.',
    )
    expect(citySearchLimitMessage(61, t)).toBe('Too many searches, try again in about 2 minutes.')
  })

  it('says hours past the hour', () => {
    expect(citySearchLimitMessage(60 * 60, t)).toBe(
      'Too many searches, try again in about an hour.',
    )
    expect(citySearchLimitMessage(3 * 60 * 60 + 1, t)).toBe(
      'Too many searches, try again in about 4 hours.',
    )
  })

  it('uses a key of its own for each sentence', () => {
    const keys = [undefined, 600, 3600, 7200].map((seconds) => {
      let used = ''
      citySearchLimitMessage(seconds, (key, fallback) => ((used = key), fallback))
      return used
    })
    expect(keys).toEqual([
      'profile.optional.search_city_limited',
      'profile.optional.search_city_limited_minutes',
      'profile.optional.search_city_limited_hour',
      'profile.optional.search_city_limited_hours',
    ])
  })
})
