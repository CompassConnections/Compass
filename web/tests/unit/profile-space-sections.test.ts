import {getTranslationMethod} from 'common/translate'
import {
  covidConsciousRow,
  dietRow,
  getDetailRows,
  healthTicks,
} from 'web/lib/profile/profile-details'
import {spaceCardText, veganReasonsSentence} from 'web/lib/spaces/labels'
import {
  covidSection,
  impactSection,
  spaceSections,
  veganSection,
  veganSectionHeading,
} from 'web/lib/spaces/profile-sections'

import fr from '../../../common/messages/fr.json'

const t = getTranslationMethod('en', {})
const tFr = getTranslationMethod('fr', fr as Record<string, string>)
// `yearsSince` reads today's date, so the years are counted back from the current one.
const yearsAgo = (n: number) => new Date().getFullYear() - n

const profile = (overrides: Record<string, any> = {}) =>
  ({id: 1, user_id: 'u1', user: {id: 'u1', name: 'Jane', username: 'jane'}, ...overrides}) as any

describe('veganSectionHeading', () => {
  it('asks why, with the duration, when there is a why', () => {
    expect(veganSectionHeading(yearsAgo(6), true, t)).toBe("Why I've been vegan for 6 years")
    expect(veganSectionHeading(yearsAgo(1), true, t)).toBe("Why I've been vegan for a year")
    expect(veganSectionHeading(yearsAgo(0), true, t)).toBe('Why I went vegan this year')
    expect(veganSectionHeading(null, true, t)).toBe("Why I'm vegan")
  })

  it('states the duration when there is only activism or scope', () => {
    expect(veganSectionHeading(yearsAgo(6), false, t)).toBe('Vegan for 6 years')
    expect(veganSectionHeading(yearsAgo(1), false, t)).toBe('Vegan for 1 year')
    expect(veganSectionHeading(yearsAgo(0), false, t)).toBe('Vegan since this year')
    expect(veganSectionHeading(undefined, false, t)).toBe('Being vegan')
  })

  it('ignores a year in the future', () => {
    expect(veganSectionHeading(new Date().getFullYear() + 1, true, t)).toBe("Why I'm vegan")
  })
})

describe('veganReasonsSentence', () => {
  it('reads the reasons as one English sentence, with the serial comma', () => {
    expect(veganReasonsSentence(['animals'], t, 'en')).toBe('For the animals')
    expect(veganReasonsSentence(['animals', 'health'], t, 'en')).toBe(
      'For the animals and my health',
    )
    expect(veganReasonsSentence(['animals', 'environment', 'health'], t, 'en')).toBe(
      'For the animals, the environment, and my health',
    )
    expect(
      veganReasonsSentence(['animals', 'environment', 'health', 'religion_culture'], t, 'en'),
    ).toBe('For the animals, the environment, my health, and religion or culture')
  })

  it('keeps the serial comma for every English variant', () => {
    expect(veganReasonsSentence(['animals', 'environment', 'health'], t, 'en-GB')).toBe(
      'For the animals, the environment, and my health',
    )
  })

  it('reads in French, with the French list rule', () => {
    expect(veganReasonsSentence(['animals', 'environment', 'health'], tFr, 'fr')).toBe(
      'Pour les animaux, l’environnement et ma santé',
    )
    expect(veganReasonsSentence(['animals', 'religion_culture'], tFr, 'fr')).toBe(
      'Pour les animaux et des raisons religieuses ou culturelles',
    )
  })

  it('is absent with no reason', () => {
    expect(veganReasonsSentence([], t, 'en')).toBeUndefined()
    expect(veganReasonsSentence(null, t, 'en')).toBeUndefined()
  })
})

describe('spaceCardText', () => {
  it('joins the years and the reasons sentence with a dot on a Vegan space card', () => {
    const card = spaceCardText(
      profile({vegan_since: yearsAgo(6), vegan_reasons: ['animals', 'religion_culture']}),
      'vegan',
      t,
      'en',
    )
    expect(card.facts).toBe('Vegan for 6 years · For the animals and religion or culture')
    expect(spaceCardText(profile({vegan_reasons: ['health']}), 'vegan', t, 'en').facts).toBe(
      'For my health',
    )
  })
})

describe('veganSection', () => {
  const vegan = profile({
    diet: ['vegan'],
    vegan_since: yearsAgo(6),
    vegan_reasons: ['animals', 'environment'],
    diet_details: '  I am against\nall exploitation.  ',
    vegan_activism: 'quiet',
    vegan_scope: ['food', 'clothing', 'cosmetics'],
  })

  it('lays out reasons, own words and the ticked facts', () => {
    expect(veganSection(vegan, t, 'en')).toEqual({
      key: 'vegan',
      heading: "Why I've been vegan for 6 years",
      reasons: 'For the animals and the environment',
      words: 'I am against\nall exploitation.',
      facts: [
        {key: 'scope', label: 'Applies to', items: ['Food', 'Clothing', 'Cosmetics']},
        {key: 'activism', label: 'Activism', items: ['Quietly vegan']},
      ],
    })
  })

  it('is absent with nothing but a year, or nothing at all', () => {
    expect(veganSection(profile({diet: ['vegan'], vegan_since: 2020}), t, 'en')).toBeNull()
    expect(veganSection(profile({diet: ['vegan']}), t, 'en')).toBeNull()
    // Blank own words are no words.
    expect(veganSection(profile({diet: ['vegan'], diet_details: '   '}), t, 'en')).toBeNull()
  })

  it('is absent for a diet that is not vegan, even with vegan answers left in the row', () => {
    // Unticking vegan keeps the columns: they must not show.
    expect(veganSection({...vegan, diet: ['vegetarian']}, t, 'en')).toBeNull()
    expect(veganSection({...vegan, diet: ['vegan', 'omnivore']}, t, 'en')).toBeNull()
    expect(veganSection({...vegan, diet: null}, t, 'en')).toBeNull()
  })

  it('shows with activism or scope alone, under the duration', () => {
    const section = veganSection(
      profile({diet: ['vegan'], vegan_since: yearsAgo(3), vegan_scope: ['entertainment']}),
      t,
      'en',
    )
    expect(section).toMatchObject({
      heading: 'Vegan for 3 years',
      reasons: undefined,
      words: undefined,
      facts: [{key: 'scope', items: ['Entertainment']}],
    })
  })

  it('shows with own words alone', () => {
    expect(
      veganSection(profile({diet: ['vegan', 'vegetarian'], diet_details: 'Why not'}), t, 'en'),
    ).toMatchObject({heading: "Why I'm vegan", reasons: undefined, words: 'Why not', facts: []})
  })
})

describe('impactSection', () => {
  const member = (overrides: Record<string, any> = {}) =>
    profile({
      spaces: [{space: 'impact', paths: ['work', 'giving'], verified: false}],
      impact_since: yearsAgo(4),
      impact_giving: 'over_10',
      ...overrides,
    })

  it('holds the words and the fact lines under "Why ..., and how"', () => {
    expect(impactSection(member({impact_details: ' I give.\nA lot. '}), t)).toEqual({
      key: 'impact',
      heading: 'Why I take doing good seriously, and how',
      words: 'I give.\nA lot.',
      facts: [
        {key: 'paths', label: 'Through', items: ['Work', 'Giving']},
        {key: 'since', label: 'How long', items: ['for 4 years']},
        {key: 'giving', label: 'Giving', items: ['More than 10% of my income']},
      ],
    })
  })

  it('asks only why with the words alone', () => {
    expect(impactSection(profile({impact_details: 'Because.'}), t)).toEqual({
      key: 'impact',
      heading: 'Why I take doing good seriously',
      words: 'Because.',
      facts: [],
    })
  })

  it('says how with the facts alone, and shows each line only when filled', () => {
    expect(impactSection(member(), t)).toMatchObject({heading: 'How I do good', words: undefined})
    expect(impactSection(profile({impact_since: yearsAgo(0)}), t)?.facts).toEqual([
      {key: 'since', label: 'How long', items: ['since this year']},
    ])
    const giving = (g: string) => impactSection(profile({impact_giving: g}), t)?.facts[0].items[0]
    expect(giving('under_5')).toBe('Less than 5% of my income')
    expect(giving('5_to_10')).toBe('5 to 10% of my income')
  })

  it('reads the headings and lines in French', () => {
    const section = impactSection(member({impact_details: 'Parce que.'}), tFr)
    expect(section?.heading).toBe('Pourquoi et comment je fais le bien')
    expect(section?.facts.map((f) => `${f.label}: ${f.items.join(', ')}`)).toEqual([
      'Par: Travail, Dons',
      'Durée: depuis 4 ans',
      'Dons: Plus de 10 % de mes revenus',
    ])
    expect(impactSection(profile({impact_details: 'x'}), tFr)?.heading).toBe(
      'Pourquoi faire le bien compte autant pour moi',
    )
    expect(impactSection(member(), tFr)?.heading).toBe('Comment je fais le bien')
  })

  it('is absent with nothing to show', () => {
    expect(impactSection(profile({impact_details: ' '}), t)).toBeNull()
    expect(impactSection(profile({spaces: [{space: 'vegan', paths: []}]}), t)).toBeNull()
  })

  it('has no row in Details', () => {
    const rows = getDetailRows(member({impact_details: 'Because.'}), t, {
      measurementSystem: 'metric',
      locale: 'en',
    })
    expect(rows.map((r) => r.key)).not.toContain('impact')
  })
})

describe('spaceSections', () => {
  it('puts vegan before impact', () => {
    const sections = spaceSections(
      profile({diet: ['vegan'], vegan_reasons: ['health'], impact_details: 'Because.'}),
      t,
      'en',
    )
    expect(sections.map((s) => s.key)).toEqual(['vegan', 'impact'])
  })
})

describe('dietRow', () => {
  it('leaves the duration to the heading of the vegan section when there is one', () => {
    const row = dietRow(
      profile({
        diet: ['vegan'],
        vegan_since: yearsAgo(6),
        vegan_reasons: ['animals'],
        diet_details: 'Words',
      }),
      t,
    )
    expect(row).toMatchObject({text: 'Vegan'})
    expect(row?.details).toBeUndefined()
    // Any one of reasons, own words, scope or activism makes the section.
    for (const filled of [
      {vegan_reasons: ['health']},
      {diet_details: 'Words'},
      {vegan_scope: ['food']},
      {vegan_activism: 'quiet'},
    ]) {
      const p = profile({diet: ['vegan', 'vegetarian'], vegan_since: yearsAgo(6), ...filled})
      expect(dietRow(p, t)?.details).toBeUndefined()
    }
  })

  it('keeps the duration for a vegan with no section, without the stutter', () => {
    expect(dietRow(profile({diet: ['vegan'], vegan_since: yearsAgo(6)}), t)).toMatchObject({
      text: 'Vegan',
      details: 'for 6 years',
    })
    expect(dietRow(profile({diet: ['vegan'], vegan_since: yearsAgo(1)}), t)?.details).toBe(
      'for 1 year',
    )
    expect(dietRow(profile({diet: ['vegan'], vegan_since: yearsAgo(0)}), t)?.details).toBe(
      'since this year',
    )
  })

  it('names the diet in the duration when vegan is not the only value', () => {
    const row = dietRow(profile({diet: ['vegan', 'vegetarian'], vegan_since: yearsAgo(6)}), t)
    expect(row).toMatchObject({text: 'Vegan, vegetarian', details: 'Vegan for 6 years'})
  })

  it('has no quiet line for a vegan without a year', () => {
    expect(dietRow(profile({diet: ['vegan'], diet_details: 'Words'}), t)?.details).toBeUndefined()
  })

  it('quotes a note for another diet and ignores stale vegan answers', () => {
    const row = dietRow(
      profile({
        diet: ['vegetarian'],
        vegan_since: 2015,
        vegan_reasons: ['animals'],
        vegan_scope: ['food'],
        diet_details: 'Mostly plants',
      }),
      t,
    )
    expect(row).toMatchObject({text: 'vegetarian', details: '"Mostly plants"'})
  })
})

// docs/covid-conscious-space.md §4: every covid-conscious answer in a section of its own under the bio.
describe('covidSection', () => {
  const answers = {
    covid_conscious: true,
    covid_details: '  I live with someone who is immunocompromised.\nI never stopped.  ',
    covid_precautions: ['clean_air', 'respirator_indoors'],
    covid_partner_needs: 'Someone who masks indoors, or is willing to.',
  }

  it('holds the why, the precautions in the order of the form, and the partner needs as prose', () => {
    expect(covidSection(profile(answers), t)).toEqual({
      key: 'covid-conscious',
      heading: "Why I'm covid-conscious",
      words: 'I live with someone who is immunocompromised.\nI never stopped.',
      facts: [
        {
          key: 'precautions',
          label: 'Precautions',
          items: ['Masks indoors', 'Clean air at home'],
        },
        {
          key: 'partner_needs',
          label: 'What I need in a partner or friends',
          items: ['Someone who masks indoors, or is willing to.'],
          prose: true,
        },
      ],
    })
  })

  it('puts the precautions written in their own words under the ticked ones', () => {
    const section = covidSection(
      profile({...answers, covid_precautions_other: ' I test before meeting indoors. '}),
      t,
    )
    expect(section?.facts.map((f) => f.key)).toEqual([
      'precautions',
      'precautions_other',
      'partner_needs',
    ])
    expect(section?.facts[1]).toEqual({
      key: 'precautions_other',
      label: 'Other precautions',
      items: ['I test before meeting indoors.'],
      prose: true,
    })
  })

  it('calls them "Precautions" when none is ticked, and they are enough for the section', () => {
    const section = covidSection(
      profile({covid_conscious: true, covid_precautions_other: 'KN95 on trains.'}),
      t,
    )
    expect(section?.facts).toEqual([
      {key: 'precautions_other', label: 'Precautions', items: ['KN95 on trains.'], prose: true},
    ])
  })

  it('reads "all indoor public places" alone on a profile that holds both mask answers', () => {
    const section = covidSection(
      profile({...answers, covid_precautions: ['mask_crowded', 'respirator_indoors']}),
      t,
    )
    expect(section?.facts[0].items).toEqual(['Masks indoors'])
  })

  it('reads the answer in some places, and masking outdoors beside either answer', () => {
    const items = (covid_precautions: string[]) =>
      covidSection(profile({...answers, covid_precautions}), t)?.facts[0].items
    expect(items(['mask_outdoor_crowds', 'mask_crowded'])).toEqual([
      'Masks indoors in some places',
      'Masks in outdoor crowds',
    ])
    expect(items(['no_indoor_dining', 'mask_outdoor_crowds', 'respirator_indoors'])).toEqual([
      'Masks indoors',
      'Masks in outdoor crowds',
      'No indoor dining',
    ])
  })

  it('names the section without a question when the why is missing', () => {
    const section = covidSection(profile({...answers, covid_details: ' '}), t)
    expect(section?.heading).toBe('Being covid-conscious')
    expect(section?.words).toBeUndefined()
  })

  it('is for a member who is not in the space too', () => {
    expect(covidSection(profile({...answers, spaces: []}), t)).not.toBeNull()
  })

  it('is not drawn for the tick alone, which the Details row says', () => {
    expect(covidSection(profile({covid_conscious: true}), t)).toBeNull()
    expect(covidConsciousRow(profile({covid_conscious: true}), t)).toEqual({
      key: 'covid_conscious',
      title: 'COVID',
      text: 'Covid-conscious',
    })
  })

  it('says "Open to precautions" in the Details row, and "more" beside the tick', () => {
    expect(covidConsciousRow(profile({covid_open: true}), t)?.text).toBe('Open to precautions')
    expect(covidConsciousRow(profile({covid_conscious: true, covid_open: true}), t)?.text).toBe(
      'Covid-conscious · Open to more precautions',
    )
    expect(covidConsciousRow(profile({}), t)).toBeNull()
    // No answers of their own: the section under the bio is for the covid-conscious tick.
    expect(covidSection(profile({covid_open: true, covid_details: 'Why'}), t)).toBeNull()
  })

  it('does not read answers kept from before the tick was removed', () => {
    expect(covidSection(profile({...answers, covid_conscious: null}), t)).toBeNull()
    expect(covidSection(profile({...answers, covid_conscious: false}), t)).toBeNull()
    expect(covidConsciousRow(profile({...answers, covid_conscious: null}), t)).toBeNull()
  })

  it('comes after the two other sections', () => {
    const sections = spaceSections(
      profile({
        ...answers,
        diet: ['vegan'],
        vegan_reasons: ['animals'],
        impact_details: 'Because.',
      }),
      t,
      'en',
    )
    expect(sections.map((s) => s.key)).toEqual(['vegan', 'impact', 'covid-conscious'])
  })
})

describe('healthTicks', () => {
  it('names what the member ticked, and nothing for a tick that is not set', () => {
    expect(healthTicks(profile({has_disability: true, has_chronic_illness: true}), t)).toEqual([
      'Disabled',
      'Chronically ill',
    ])
    expect(healthTicks(profile({has_disability: false, has_chronic_illness: true}), t)).toEqual([
      'Chronically ill',
    ])
    expect(healthTicks(profile(), t)).toEqual([])
  })
})
