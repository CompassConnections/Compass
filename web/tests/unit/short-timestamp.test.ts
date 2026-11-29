import {shortTimestamp} from 'web/lib/util/time'

const DAY = 24 * 60 * 60 * 1000

describe('shortTimestamp', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-11-29T12:00:00Z'))
  })
  afterEach(() => {
    jest.useRealTimers()
  })

  it('counts hours and days inside a week', () => {
    expect(shortTimestamp(Date.now() - 3 * 60 * 60 * 1000)).toBe('3h')
    expect(shortTimestamp(Date.now() - 4 * DAY)).toBe('4d')
    expect(shortTimestamp(Date.now() - 6.9 * DAY)).toBe('6d')
  })

  it('translates the unit when given a translator', () => {
    const t = (key: string, fallback: string) => (key === 'time.units.d' ? 'j' : fallback)
    expect(shortTimestamp(Date.now() - 4 * DAY, t)).toBe('4j')
  })

  it('gives the date from a week on, in the locale', () => {
    expect(shortTimestamp(Date.now() - 7 * DAY, undefined, 'en')).toBe('Nov 22')
    expect(shortTimestamp(Date.now() - 11 * DAY, undefined, 'fr')).toBe('18 nov.')
  })

  it('adds the year once it is not this one', () => {
    expect(shortTimestamp(new Date('2025-12-24T12:00:00Z'), undefined, 'en')).toBe('Dec 24, 2025')
  })
})
