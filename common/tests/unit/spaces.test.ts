import {canReach, isSinceYear, isVeganDiet, meetsSpaceRule, yearsSince} from 'common/spaces'

describe('the Vegan rule', () => {
  it('asks for vegan and refuses omnivore beside it', () => {
    expect(isVeganDiet(['vegan'])).toBe(true)
    // Some members tick both vegan and vegetarian, and they belong.
    expect(isVeganDiet(['vegan', 'veg'])).toBe(true)
    expect(isVeganDiet(['vegan', 'omnivore'])).toBe(false)
    expect(isVeganDiet(['veg'])).toBe(false)
    expect(isVeganDiet(null)).toBe(false)
  })

  it('is the only rule a profile can be tested against', () => {
    expect(meetsSpaceRule('vegan', {diet: ['omnivore']})).toBe(false)
    expect(meetsSpaceRule('impact', {diet: ['omnivore']})).toBe(true)
  })
})

// docs/spaces.md §6: the table of who finds and writes to whom.
describe('who can reach whom', () => {
  const member = (spaces: string[], open = true) => ({spaces, discoverableOutsideSpaces: open})
  const veganOnly = member(['vegan'], false)
  const veganOpen = member(['vegan'])
  const impactOnly = member(['impact'], false)
  const outsider = member([])

  it.each([
    ['space-only, shared space', veganOnly, veganOpen, true],
    ['space-only, no shared space', veganOnly, impactOnly, false],
    ['space-only and a member of no space', veganOnly, outsider, false],
    ['open member of a space and a member of no space', veganOpen, outsider, true],
    ['two members of no space', outsider, outsider, true],
  ])('%s', (_name, a, b, expected) => {
    expect(canReach(a, b)).toBe(expected)
    // One rule, both ways: you can find whoever can find you.
    expect(canReach(b, a)).toBe(expected)
  })

  it('treats "only my spaces" as meaningless without a space', () => {
    expect(canReach(member([], false), outsider)).toBe(true)
  })
})

describe('the "since" years', () => {
  const now = new Date('2026-06-01')
  it('accepts a year that can be true', () => {
    expect(isSinceYear(2019, now)).toBe(true)
    expect(isSinceYear(2027, now)).toBe(false)
    expect(isSinceYear(1800, now)).toBe(false)
    expect(isSinceYear(2019.5, now)).toBe(false)
  })
  it('counts whole years', () => {
    expect(yearsSince(2020, now)).toBe(6)
    expect(yearsSince(2026, now)).toBe(0)
    expect(yearsSince(null, now)).toBeUndefined()
  })
})
