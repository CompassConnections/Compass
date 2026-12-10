import {hasSearchCriteria, pickKnownFilters} from 'common/filters'
import {formatFilters} from 'common/filters-format'

describe('hasSearchCriteria', () => {
  it('rejects a search with nothing set', () => {
    expect(hasSearchCriteria({})).toBe(false)
    expect(hasSearchCriteria(null)).toBe(false)
    expect(hasSearchCriteria(undefined)).toBe(false)
  })

  it('rejects the fields every search carries anyway', () => {
    expect(hasSearchCriteria({orderBy: 'created_time', shortBio: true})).toBe(false)
  })

  it('rejects the default language filter, which is pre-set rather than chosen', () => {
    expect(hasSearchCriteria({languages: ['english']})).toBe(false)
    expect(
      hasSearchCriteria({languages: ['english'], orderBy: 'created_time', shortBio: true}),
    ).toBe(false)
    expect(hasSearchCriteria({languages: []})).toBe(false)
  })

  it('accepts a language the member actually picked', () => {
    expect(hasSearchCriteria({languages: ['german']})).toBe(true)
    expect(hasSearchCriteria({languages: ['english', 'german']})).toBe(true)
  })

  it('accepts any other filter, including one alongside the ignored fields', () => {
    expect(hasSearchCriteria({genders: ['woman']})).toBe(true)
    expect(hasSearchCriteria({pref_age_min: 30})).toBe(true)
    expect(hasSearchCriteria({name: 'ana'})).toBe(true)
    expect(hasSearchCriteria({languages: ['english'], diet: ['vegan']})).toBe(true)
  })

  it('treats a location filter as a criterion of its own', () => {
    expect(hasSearchCriteria({}, {location: {name: 'Porto'}})).toBe(true)
  })

  it('ignores empty values', () => {
    expect(hasSearchCriteria({genders: [], name: '', diet: undefined})).toBe(false)
  })
})

describe('formatFilters', () => {
  // The alert email reads the list cold, so two entries are spelled out there; the chips keep theirs.
  // The language is spelled out in both since 2026-11-28; only the two-way entry differs.
  it('spells out the language everywhere, and the two-way search in words for the email only', () => {
    const search = {twoWay: true, languages: ['english']} as any
    expect(formatFilters(search, null, {})).toEqual(['Two-way search', 'Speaking English'])
    expect(formatFilters({languages: ['english', 'french']} as any, null, {})).toEqual([
      'Speaking English, French',
    ])
    expect(formatFilters(search, null, {}, undefined, undefined, {inWords: true})).toEqual([
      'Looking for someone like you',
      'Speaking English',
    ])
  })

  it('leaves out a filter the app no longer has', () => {
    // `wants_kids_strength` was replaced by the range; old saved searches still carry it.
    const stale = {genders: ['female'], wants_kids_strength: 2} as any
    expect(formatFilters(stale, null, {})).toEqual(['Woman'])
  })

  it('labels the substance intention filters, not their raw keys', () => {
    expect(
      formatFilters(
        {cannabis_intention: ['recreational'], psychedelics_intention: ['recreational']} as any,
        null,
        {},
      ),
    ).toEqual(['Psychedelics (intentions): Recreational', 'Cannabis (intentions): Recreational'])
  })

  it('drops the label where the value says what it is', () => {
    expect(
      formatFilters(
        {
          diet: ['veg', 'vegan'],
          education_levels: ['masters'],
          political_beliefs: ['progressive'],
          mbti: ['intj'],
        } as any,
        null,
        {},
      ),
    ).toEqual(['Masters', 'Vegetarian, Vegan', 'Progressive', 'INTJ'])
  })

  it('keeps the diet label for "Other" on its own', () => {
    expect(formatFilters({diet: ['other']} as any, null, {})).toEqual(['Diet: Other'])
  })

  it('keeps the has-photos filter among the known ones', () => {
    expect(pickKnownFilters({hasPhoto: true})).toEqual({hasPhoto: true})
    expect(formatFilters({hasPhoto: true}, null, {})).toEqual(['Has photos'])
  })

  // docs/covid-conscious-space.md §5: yes, no or either. "No" is a filter too, and gets its chip.
  it('names the three health ticks, set to yes or to no', () => {
    expect(
      formatFilters(
        {has_disability: true, has_chronic_illness: false, covid_conscious: true},
        null,
        {},
      ),
    ).toEqual(['Disabled', 'Not chronically ill', 'Covid-conscious'])
    expect(formatFilters({has_disability: false, covid_conscious: false}, null, {})).toEqual([
      'Not disabled',
      'Not covid-conscious',
    ])
    // Left out, a tick is no filter: the search with nothing else in it reads as any other empty one.
    expect(formatFilters({has_disability: undefined}, null, {})).toEqual(
      formatFilters({}, null, {}),
    )
  })

  it('says "Doesn\'t drink" for a ceiling of zero drinks', () => {
    expect(formatFilters({drinks_max: 0}, null, {})).toEqual(["Doesn't drink"])
    expect(formatFilters({drinks_min: 0, drinks_max: 0}, null, {})).toEqual(["Doesn't drink"])
    expect(formatFilters({drinks_max: 4}, null, {})).toEqual(['Drinks: up to 4 per month'])
  })

  it('names a country without a label', () => {
    expect(formatFilters({country: 'France'} as any, null, {})).toEqual(['France'])
  })

  it('names the kid-desire range by its answers', () => {
    expect(formatFilters({wants_kids_range_min: 3}, null, {})).toEqual(['Kids: lean yes to yes'])
  })
})
