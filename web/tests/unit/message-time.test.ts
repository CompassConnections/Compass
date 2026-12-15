import {dayLabel, formatClockTime} from 'web/lib/util/time'

// Local times throughout: a day is the reader's own, whatever the time zone the tests run in.
const NOON = new Date(2026, 10, 29, 12, 0)

describe('formatClockTime', () => {
  it('writes the time of day as the locale does', () => {
    const time = new Date(2026, 10, 29, 14, 32)
    // The space before "PM" is a narrow no-break one in recent ICU data.
    expect(formatClockTime(time, 'en')).toMatch(/^2:32\sPM$/)
    expect(formatClockTime(time, 'fr')).toBe('14:32')
    expect(formatClockTime(time, 'de')).toBe('14:32')
  })
})

describe('dayLabel', () => {
  it('names today and yesterday', () => {
    expect(dayLabel(new Date(2026, 10, 29, 0, 5), undefined, 'en', NOON)).toBe('Today')
    expect(dayLabel(new Date(2026, 10, 28, 23, 55), undefined, 'en', NOON)).toBe('Yesterday')
  })

  it('goes by the calendar day, not by 24 hours', () => {
    // 13 hours before noon is yesterday evening; 11 hours before is this morning.
    expect(dayLabel(new Date(2026, 10, 28, 23, 0), undefined, 'en', NOON)).toBe('Yesterday')
    expect(dayLabel(new Date(2026, 10, 29, 1, 0), undefined, 'en', NOON)).toBe('Today')
  })

  it('translates them when given a translator', () => {
    const t = (key: string, fallback: string) =>
      key === 'messages.day.today'
        ? 'Aujourd’hui'
        : key === 'messages.day.yesterday'
          ? 'Hier'
          : fallback
    expect(dayLabel(new Date(2026, 10, 29, 9, 0), t, 'fr', NOON)).toBe('Aujourd’hui')
    expect(dayLabel(new Date(2026, 10, 28, 9, 0), t, 'fr', NOON)).toBe('Hier')
  })

  it('gives the date in full before that, starting on a capital', () => {
    const time = new Date(2026, 10, 25, 9, 0)
    expect(dayLabel(time, undefined, 'en', NOON)).toBe('Wednesday, November 25')
    expect(dayLabel(time, undefined, 'fr', NOON)).toBe('Mercredi 25 novembre')
    expect(dayLabel(time, undefined, 'de', NOON)).toBe('Mittwoch, 25. November')
  })

  it('adds the year once it is not this one', () => {
    expect(dayLabel(new Date(2025, 11, 24, 9, 0), undefined, 'en', NOON)).toBe(
      'Wednesday, December 24, 2025',
    )
  })
})
