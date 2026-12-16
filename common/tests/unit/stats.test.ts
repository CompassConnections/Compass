import {
  averageFreeTextWords,
  FREE_TEXT_CHARS_PER_WORD,
  FREE_TEXT_PROFILE_FIELDS,
  isReplyRatePublished,
  membershipBadges,
  MONTHLY_JOINERS_DAYS,
  monthlyJoiners,
  spaceGrowthFigures,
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
  it('counts the last 30 days as they are, not an average over several months', () => {
    expect(MONTHLY_JOINERS_DAYS).toBe(30)
    // The 30-day windows of November 2026, newest first: 83, 145, 128.
    const growth = [growthDay(70, 128), growthDay(40, 145), growthDay(5, 83)]
    expect(monthlyJoiners(growth, NOW)).toBe(83)
  })

  it('counts today and the 29 days before it, and nothing older', () => {
    expect(monthlyJoiners([growthDay(0, 30)], NOW)).toBe(30)
    expect(monthlyJoiners([growthDay(29, 30)], NOW)).toBe(30)
    expect(monthlyJoiners([growthDay(30, 30)], NOW)).toBe(0)
  })

  it('is zero when nobody joined', () => {
    expect(monthlyJoiners([], NOW)).toBe(0)
  })
})

describe('membershipBadges', () => {
  const badges = (profiles: number, joinedInWindow: number) =>
    membershipBadges({profiles, memberGrowth: [growthDay(10, joinedInWindow)]}, NOW)

  it('rounds the members down to the hundred and the arrivals down to the ten', () => {
    expect(badges(1179, 110)).toEqual({
      members: {label: 'members', count: '1100+'},
      joining: {label: 'joining every month', count: '110+'},
    })
    expect(badges(1199, 119)).toEqual({
      members: {label: 'members', count: '1100+'},
      joining: {label: 'joining every month', count: '110+'},
    })
    expect(badges(1200, 120)).toEqual({
      members: {label: 'members', count: '1200+'},
      joining: {label: 'joining every month', count: '120+'},
    })
  })

  it('never rounds up, so the "+" stays true', () => {
    expect(badges(1099, 99)).toEqual({
      members: {label: 'members', count: '1000+'},
      joining: {label: 'joining every month', count: '90+'},
    })
  })

  it('gives the exact arrivals under ten a month, not "0+"', () => {
    expect(badges(1179, 9).joining.count).toBe('9')
    expect(badges(1179, 0).joining.count).toBe('0')
  })

  it('gives the exact count under a hundred members', () => {
    expect(badges(42, 30).members.count).toBe('42')
  })
})

// The numbers below are for a floor of 70% (`MIN_REPLY_RATE_PUBLISHED`): they change with it.
describe('isReplyRatePublished', () => {
  it('publishes a rate at the floor or above', () => {
    expect(isReplyRatePublished({replied: 14, base: 20})).toBe(true)
    expect(isReplyRatePublished({replied: 150, base: 178})).toBe(true)
  })

  it('hides a rate under the floor', () => {
    expect(isReplyRatePublished({replied: 64, base: 178})).toBe(false)
    // Half answered was published while the floor was 50%.
    expect(isReplyRatePublished({replied: 11, base: 22})).toBe(false)
  })

  // 69.6% would print as "70%": the floor is on what was measured, not on what is printed.
  it('decides on the exact ratio, not the rounded percentage', () => {
    expect(isReplyRatePublished({replied: 174, base: 250})).toBe(false)
  })

  it('hides an empty window', () => {
    expect(isReplyRatePublished({replied: 0, base: 0})).toBe(false)
  })
})

describe('spaceGrowthFigures', () => {
  // The Vegan space opened on 2026-11-30: very new on the first date, past its first 60 days on the
  // second.
  const NEW = new Date('2026-12-16T12:00:00Z')
  const LATER = new Date('2027-03-01T12:00:00Z')
  const day = (now: Date, daysAgo: number, total: number) => ({
    day: new Date(now.getTime() - daysAgo * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
    total,
    completed: 0,
  })

  it('gives the exact member count, and no arrivals while the space is very new', () => {
    // Everyone joined inside the window, so the arrivals would repeat the count.
    const stats = {profiles: 154, memberGrowth: [day(NEW, 16, 103), day(NEW, 1, 51)]}
    expect(spaceGrowthFigures(stats, 'vegan', NEW)).toEqual({members: '154'})
  })

  it('adds the arrivals of the last 30 days, rounded down to the ten, once it is older', () => {
    const stats = {profiles: 212, memberGrowth: [day(LATER, 60, 154), day(LATER, 5, 58)]}
    expect(spaceGrowthFigures(stats, 'vegan', LATER)).toEqual({members: '212', joining: '50+'})
  })

  it('leaves the arrivals out when nobody joined in the window', () => {
    const stats = {profiles: 154, memberGrowth: [day(LATER, 60, 154)]}
    expect(spaceGrowthFigures(stats, 'vegan', LATER)).toEqual({members: '154'})
  })

  it('gives nothing under the count a space shows, new or not', () => {
    expect(spaceGrowthFigures({profiles: 4, memberGrowth: [day(NEW, 2, 4)]}, 'vegan', NEW)).toEqual(
      {},
    )
    expect(
      spaceGrowthFigures({profiles: 29, memberGrowth: [day(LATER, 2, 12)]}, 'vegan', LATER),
    ).toEqual({})
  })
})
