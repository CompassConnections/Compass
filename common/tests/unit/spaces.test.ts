import {
  canReach,
  covidMaskIndoors,
  isNewSpace,
  isRuleSpace,
  isSinceYear,
  isVeganDiet,
  meetsSpaceRule,
  NEW_SPACE_DAYS,
  RULE_SPACE_SLUGS,
  saysCovidConscious,
  saysVegan,
  shownCovidPrecautions,
  SPACE_LIST,
  SPACE_RULE_FIELD,
  withCovidMaskIndoors,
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

// docs/covid-conscious-space.md §4: "Indoors, I mask" has one answer; the rest are independent.
describe('the precautions', () => {
  it('reads one answer to "Indoors, I mask", the wider one on a profile that holds both', () => {
    expect(covidMaskIndoors(['clean_air', 'mask_crowded'])).toBe('mask_crowded')
    expect(covidMaskIndoors(['mask_crowded', 'respirator_indoors'])).toBe('respirator_indoors')
    expect(covidMaskIndoors(['mask_outdoor_crowds', 'clean_air'])).toBeNull()
    expect(covidMaskIndoors(null)).toBeNull()
  })

  it('sets the answer in place of the other one, and leaves the rest', () => {
    expect(withCovidMaskIndoors(['mask_crowded', 'clean_air'], 'respirator_indoors')).toEqual([
      'respirator_indoors',
      'clean_air',
    ])
    expect(
      withCovidMaskIndoors(['respirator_indoors', 'mask_outdoor_crowds'], 'mask_crowded'),
    ).toEqual(['mask_crowded', 'mask_outdoor_crowds'])
    // A profile saved under the first wording, with both: one is left.
    expect(withCovidMaskIndoors(['mask_crowded', 'respirator_indoors'], 'mask_crowded')).toEqual([
      'mask_crowded',
    ])
  })

  it('clears the answer and keeps the rest', () => {
    expect(withCovidMaskIndoors(['respirator_indoors', 'clean_air'], null)).toEqual(['clean_air'])
    expect(withCovidMaskIndoors(null, null)).toEqual([])
  })

  it('shows them in the order of the form, masking outdoors beside either indoor answer', () => {
    expect(
      shownCovidPrecautions([
        'clean_air',
        'mask_outdoor_crowds',
        'mask_crowded',
        'respirator_indoors',
      ]),
    ).toEqual(['respirator_indoors', 'mask_outdoor_crowds', 'clean_air'])
    expect(shownCovidPrecautions(['mask_outdoor_crowds', 'mask_crowded'])).toEqual([
      'mask_crowded',
      'mask_outdoor_crowds',
    ])
    expect(shownCovidPrecautions(null)).toEqual([])
  })
})

describe('a very new space', () => {
  it('is one that opened less than 60 days ago', () => {
    // The Vegan space opened on 2026-11-30.
    expect(NEW_SPACE_DAYS).toBe(60)
    expect(isNewSpace('vegan', new Date('2026-11-30T08:00:00Z'))).toBe(true)
    expect(isNewSpace('vegan', new Date('2027-01-28T23:59:00Z'))).toBe(true)
    expect(isNewSpace('vegan', new Date('2027-01-29T00:00:00Z'))).toBe(false)
  })

  it('has an opening day for every space, written as a date', () => {
    for (const space of SPACE_LIST) {
      expect(space.openedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(Number.isNaN(new Date(space.openedOn).getTime())).toBe(false)
    }
  })
})
