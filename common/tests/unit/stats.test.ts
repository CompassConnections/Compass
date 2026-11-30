import {
  averageFreeTextWords,
  FREE_TEXT_CHARS_PER_WORD,
  FREE_TEXT_PROFILE_FIELDS,
  membershipLine,
  MONTHLY_JOINERS_MONTHS,
  monthlyJoiners,
} from 'common/stats'

describe('averageFreeTextWords', () => {
  it('turns an average length in characters into words, to the nearest ten', () => {
    expect(averageFreeTextWords(1200)).toBe(200)
    expect(averageFreeTextWords(1124)).toBe(190)
    expect(averageFreeTextWords(1110)).toBe(190)
    expect(averageFreeTextWords(1109)).toBe(180)
  })

  it('is zero for no text, so the home page can leave the number out', () => {
    expect(averageFreeTextWords(0)).toBe(0)
    expect(averageFreeTextWords(20)).toBe(0)
  })

  // The estimate may fall short of what members wrote, never go over: English prose runs at five
  // to six characters a word with its space.
  it('does not count more words than were written', () => {
    const text =
      "I'm a nurse, finishing a degree in public health in the evenings, because I want to work on what keeps people out of hospital in the first place."
    const written = text.split(/\s+/).length
    expect(text.length / FREE_TEXT_CHARS_PER_WORD).toBeLessThanOrEqual(written)
  })
})

describe('FREE_TEXT_PROFILE_FIELDS', () => {
  it('counts the headline and the free lines, and no field twice', () => {
    expect(FREE_TEXT_PROFILE_FIELDS).toEqual(
      expect.arrayContaining([
        'headline',
        'religious_beliefs',
        'gender_details',
        'accessibility_notes',
      ]),
    )
    expect(new Set(FREE_TEXT_PROFILE_FIELDS).size).toBe(FREE_TEXT_PROFILE_FIELDS.length)
  })

  // The bio is counted by `bio_length`, in the query: listing its columns here would count it twice.
  it('leaves the bio to bio_length', () => {
    expect(FREE_TEXT_PROFILE_FIELDS.some((f) => f.startsWith('bio'))).toBe(false)
  })
})

// The line of the README's badge. A fixed "now", so the windows do not move with the clock.
const NOW = new Date('2026-11-29T12:00:00Z')
const growthDay = (daysAgo: number, total: number) => ({
  day: new Date(NOW.getTime() - daysAgo * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  total,
  completed: 0,
})

describe('monthlyJoiners', () => {
  it('averages the last three months, so one slow month does not stand for "every month"', () => {
    expect(MONTHLY_JOINERS_MONTHS).toBe(3)
    // The 30-day windows of November 2026, newest first: 83, 145, 128.
    const growth = [growthDay(70, 128), growthDay(40, 145), growthDay(5, 83)]
    expect(monthlyJoiners(growth, NOW)).toBeCloseTo(356 / 3)
  })

  it('counts today and the 89 days before it, and nothing older', () => {
    expect(monthlyJoiners([growthDay(0, 30)], NOW)).toBe(10)
    expect(monthlyJoiners([growthDay(89, 30)], NOW)).toBe(10)
    expect(monthlyJoiners([growthDay(90, 30)], NOW)).toBe(0)
  })

  it('is zero when nobody joined', () => {
    expect(monthlyJoiners([], NOW)).toBe(0)
  })
})

describe('membershipLine', () => {
  const line = (profiles: number, joinedInWindow: number) =>
    membershipLine({profiles, memberGrowth: [growthDay(10, joinedInWindow)]}, NOW)

  it('rounds the members down to the hundred and the arrivals down to the ten', () => {
    expect(line(1179, 356)).toBe('1100+ members and 110+ joining every month')
    expect(line(1199, 359)).toBe('1100+ members and 110+ joining every month')
    expect(line(1200, 360)).toBe('1200+ members and 120+ joining every month')
  })

  it('never rounds up, so the "+" stays true', () => {
    expect(line(1099, 299)).toBe('1000+ members and 90+ joining every month')
  })

  it('leaves the arrivals out under ten a month, not "0+"', () => {
    expect(line(1179, 29)).toBe('1100+ members')
    expect(line(1179, 0)).toBe('1100+ members')
  })

  it('gives the exact count under a hundred members', () => {
    expect(line(42, 30)).toBe('42 members and 10+ joining every month')
  })
})
