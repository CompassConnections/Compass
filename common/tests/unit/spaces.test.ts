import {
  canReach,
  isRuleSpace,
  isSinceYear,
  isVeganDiet,
  meetsSpaceRule,
  RULE_SPACE_SLUGS,
  saysCovidConscious,
  saysVegan,
  SPACE_RULE_FIELD,
  yearsSince,
} from 'common/spaces'

describe('the Vegan rule', () => {
  it('asks for vegan and refuses omnivore beside it', () => {
    expect(isVeganDiet(['vegan'])).toBe(true)
    // Some members tick both vegan and vegetarian, and they belong.
    expect(isVeganDiet(['vegan', 'veg'])).toBe(true)
    expect(isVeganDiet(['vegan', 'omnivore'])).toBe(false)
    expect(isVeganDiet(['veg'])).toBe(false)
    expect(isVeganDiet(null)).toBe(false)
  })

  it('reads the diet, where the Impact space has no rule a profile can be tested against', () => {
    expect(meetsSpaceRule('vegan', {diet: ['omnivore']})).toBe(false)
    expect(meetsSpaceRule('impact', {diet: ['omnivore']})).toBe(true)
  })
})

// docs/covid-conscious-space.md §6: the tick of the profile form is the entry rule.
describe('the Covid-conscious rule', () => {
  it('asks for the tick, and reads false and unset as not ticked', () => {
    expect(meetsSpaceRule('covid-conscious', {covid_conscious: true})).toBe(true)
    expect(meetsSpaceRule('covid-conscious', {covid_conscious: false})).toBe(false)
    expect(meetsSpaceRule('covid-conscious', {covid_conscious: null})).toBe(false)
    expect(meetsSpaceRule('covid-conscious', {})).toBe(false)
    expect(meetsSpaceRule('covid-conscious', null)).toBe(false)
  })

  it('says nothing about the two other spaces, nor they about it', () => {
    expect(meetsSpaceRule('covid-conscious', {diet: ['vegan']})).toBe(false)
    expect(meetsSpaceRule('vegan', {covid_conscious: true})).toBe(false)
    expect(meetsSpaceRule('impact', {covid_conscious: false})).toBe(true)
  })

  it('names the field each rule reads, for the spaces a profile answer opens', () => {
    expect(RULE_SPACE_SLUGS).toEqual(['vegan', 'covid-conscious'])
    expect(SPACE_RULE_FIELD).toEqual({vegan: 'diet', 'covid-conscious': 'covid_conscious'})
    expect(isRuleSpace('covid-conscious')).toBe(true)
    expect(isRuleSpace('impact')).toBe(false)
  })

  // The report reason "Is not covid-conscious" is offered on these profiles only.
  it('is said by the tick the reader is shown, or by membership of the space', () => {
    expect(saysCovidConscious({covid_conscious: true})).toBe(true)
    expect(saysCovidConscious({covid_conscious: null, spaces: [{space: 'covid-conscious'}]})).toBe(
      true,
    )
    expect(saysCovidConscious({covid_conscious: null, spaces: [{space: 'vegan'}]})).toBe(false)
    expect(saysCovidConscious(null)).toBe(false)
  })
})

// docs/spaces.md §4: the report reason "Is not vegan" is offered on these profiles only.
describe('a profile that says its member is vegan', () => {
  it('has vegan ticked in the diet the reader is shown', () => {
    expect(saysVegan({diet: ['vegan']})).toBe(true)
    expect(saysVegan({diet: ['veg', 'vegan']})).toBe(true)
    // Ticked is ticked: the entry rule of the space refuses omnivore beside it, the statement stands.
    expect(saysVegan({diet: ['vegan', 'omnivore']})).toBe(true)
  })

  it('or is in the Vegan space, with the diet kept from the reader', () => {
    expect(saysVegan({diet: null, spaces: [{space: 'vegan'}]})).toBe(true)
    expect(saysVegan({spaces: [{space: 'impact'}, {space: 'vegan'}]})).toBe(true)
  })

  it('and says nothing otherwise', () => {
    expect(saysVegan({diet: ['omnivore']})).toBe(false)
    expect(saysVegan({diet: ['veg'], spaces: [{space: 'impact'}]})).toBe(false)
    expect(saysVegan({diet: null})).toBe(false)
    expect(saysVegan({})).toBe(false)
    expect(saysVegan(null)).toBe(false)
    expect(saysVegan(undefined)).toBe(false)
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
