import {getTranslationMethod} from 'common/translate'
import {getDetailRows, getPersonalityRows} from 'web/lib/profile/profile-details'
import {toHtml} from 'web/lib/profile-export/html'
import {toExportJson} from 'web/lib/profile-export/json'
import {buildProfileExport, ExportOptions} from 'web/lib/profile-export/model'
import {EXPORT_REASONS, REASON_PLANS} from 'web/lib/profile-export/reasons'
import {blocksToText, richTextToBlocks} from 'web/lib/profile-export/rich-text'
import {toMarkdown, toPlainText} from 'web/lib/profile-export/text'

const t = getTranslationMethod('en', {})
const ctx = {measurementSystem: 'metric' as const, locale: 'en'}
const NOW = new Date('2026-11-25T12:00:00Z')

const bio = {
  type: 'doc',
  content: [
    {type: 'paragraph', content: [{type: 'text', text: 'I like long walks.'}]},
    {
      type: 'paragraph',
      content: [
        {type: 'text', text: 'Read '},
        {type: 'text', text: 'my blog', marks: [{type: 'link', attrs: {href: 'https://x.org'}}]},
        {type: 'text', text: ' for *more*', marks: [{type: 'bold'}]},
      ],
    },
    {
      type: 'bulletList',
      content: [
        {type: 'listItem', content: [{type: 'paragraph', content: [{type: 'text', text: 'Tea'}]}]},
        {
          type: 'listItem',
          content: [{type: 'paragraph', content: [{type: 'text', text: 'Chess'}]}],
        },
      ],
    },
  ],
}

const makeProfile = (overrides: Record<string, any> = {}) =>
  ({
    id: 1,
    user_id: 'u1',
    visibility: 'public',
    field_visibility: {},
    age: 34,
    gender: 'female',
    city: 'Lyon',
    country: 'France',
    headline: 'Curious about everything',
    keywords: ['hiking', 'philosophy'],
    bio,
    pinned_url: 'https://img/1.jpg',
    photo_urls: ['https://img/1.jpg', 'https://img/2.jpg'],
    occupation_title: 'Engineer',
    company: 'Acme',
    diet: ['vegan'],
    is_smoker: false,
    height_in_inches: 66,
    mbti: 'intj',
    big5_openness: 80,
    interests: ['1', '2'],
    interests_names: ['Running', 'Chess'],
    causes: [],
    causes_names: [],
    links: {x: 'jane'},
    accessibility_notes: 'Step-free venues, please.',
    user: {id: 'u1', name: 'Jane Doe', username: 'jane'},
    ...overrides,
  }) as any

const questions = [
  {
    id: 10,
    question: 'Do you want to live in a city?',
    multiple_choice_options: {Yes: 0, No: 1, Maybe: 2},
  },
  {id: 11, question: 'Cats or dogs?', multiple_choice_options: {Cats: 0, Dogs: 1}},
]

const answers = [
  {
    question_id: 10,
    multiple_choice: 0,
    pref_choices: [0, 2],
    importance: 3,
    explanation: 'Near a park',
  },
  // Skipped: never exported.
  {question_id: 11, multiple_choice: -1, pref_choices: [], importance: -1, explanation: null},
] as any[]

const build = (profile = makeProfile(), options: Partial<ExportOptions> = {}) =>
  buildProfileExport({
    profile,
    answers,
    questions: questions as any,
    t,
    ctx,
    now: NOW,
    options: {audience: 'everything', includePhotos: true, includeAnswers: true, ...options},
  })

describe('profile detail rows', () => {
  it('reads the page’s rows in the page’s order', () => {
    const rows = getDetailRows(makeProfile(), t, ctx)
    expect(rows.map((r) => r.key)).toEqual([
      'connection_goals',
      'work',
      'diet',
      'smoking',
      'height',
    ])
    // Never empty: with nothing chosen the page still says the member is open to a connection.
    expect(rows[0]).toMatchObject({title: 'Connection Goals', text: 'Connection'})
    expect(rows[1]).toMatchObject({title: 'Work', text: 'Engineer at Acme'})
    expect(rows.find((r) => r.key === 'smoking')?.text).toBe("Doesn't smoke")
  })

  it('builds the personality rows, Big Five as one line', () => {
    const rows = getPersonalityRows(makeProfile(), t)
    expect(rows.map((r) => r.key)).toEqual(['mbti', 'big5'])
    expect(rows[1].text).toBe('Openness 80')
  })

  it('adds the Big Five aspects that are filled in, in the order of the traits', () => {
    const rows = getPersonalityRows(
      makeProfile({
        big5_neuroticism: 30,
        big5_aspect_volatility: 35,
        big5_aspect_withdrawal: 41,
        big5_aspect_intellect: 90,
        big5_aspect_openness: 70,
      }),
      t,
    )
    expect(rows.map((r) => r.key)).toEqual(['mbti', 'big5', 'big5_aspects'])
    expect(rows[2]).toMatchObject({
      title: 'Big Five aspects',
      text: 'Intellect 90, Aesthetic openness 70, Withdrawal 41, Volatility 35',
    })
  })

  it('lists one aspect set alone under its trait', () => {
    const rows = getPersonalityRows(makeProfile({big5_aspect_intellect: 92}), t)
    expect(rows[2].text).toBe('Intellect 92')
  })

  it('leaves out the aspects of a trait that has no score', () => {
    const rows = getPersonalityRows(
      makeProfile({
        big5_aspect_intellect: 90,
        big5_aspect_openness: 70,
        big5_aspect_enthusiasm: 60,
        big5_aspect_assertiveness: 40,
      }),
      t,
    )
    expect(rows[2].text).toBe('Intellect 90, Aesthetic openness 70')
    expect(
      getPersonalityRows(
        makeProfile({big5_openness: null, big5_aspect_intellect: 90, big5_aspect_openness: 70}),
        t,
      ).map((r) => r.key),
    ).toEqual(['mbti'])
  })

  it('lists what they prefer in a partner from using it to not using it, whatever the stored order', () => {
    const rows = getDetailRows(
      makeProfile({
        cannabis: 'occasionally',
        cannabis_pref: ['not', 'open', 'use'],
        psychedelics: 'never_curious',
        psychedelics_pref: ['open', 'use', 'not'],
      }),
      t,
      ctx,
    )
    const note = "Prefers you use it, are open to it or don't use it"
    expect(rows.find((r) => r.key === 'cannabis')?.note).toBe(note)
    expect(rows.find((r) => r.key === 'psychedelics')?.note).toBe(note)
  })

  it('joins what they prefer in a partner with the reader’s word for "or"', () => {
    const fr = getTranslationMethod('fr', {
      'common.or': 'Ou',
      'profile.pref_you': 'Préfère que tu',
      'profile.substance_pref_viewer.use': 'en prennes',
      'profile.substance_pref_viewer.not': "n'en prennes pas",
    })
    const rows = getDetailRows(
      makeProfile({cannabis: 'occasionally', cannabis_pref: ['not', 'use']}),
      fr,
      ctx,
    )
    expect(rows.find((r) => r.key === 'cannabis')?.note).toBe(
      "Préfère que tu en prennes ou n'en prennes pas",
    )
  })
})

describe('richTextToBlocks', () => {
  it('keeps paragraphs, links, bold and lists', () => {
    const blocks = richTextToBlocks(bio as any)
    expect(blocks.map((b) => b.type)).toEqual(['paragraph', 'paragraph', 'list'])
    expect(blocks[1]).toMatchObject({
      runs: [{text: 'Read '}, {text: 'my blog', href: 'https://x.org'}, {bold: true}],
    })
    expect(blocksToText(blocks)).toBe(
      'I like long walks.\n\nRead my blog for *more*\n\n- Tea\n- Chess',
    )
  })

  it('splits a plain-text bio into paragraphs', () => {
    expect(richTextToBlocks('One\n\nTwo')).toHaveLength(2)
  })
})

describe('buildProfileExport', () => {
  it('collects the profile in the page’s words', () => {
    const data = build()
    expect(data.name).toBe('Jane Doe')
    expect(data.summary).toEqual(['Lyon, France', '34', 'Woman'])
    expect(data.keywords).toEqual(['Hiking', 'Philosophy'])
    expect(data.photos).toEqual(['https://img/1.jpg', 'https://img/2.jpg'])
    expect(data.interests).toEqual(['Chess', 'Running'])
    expect(data.url).toMatch(/\/jane$/)
  })

  it('puts the pronouns after the gender, as typed, and keeps them when the gender is hidden', () => {
    const profile = makeProfile({pronouns: 'she/her', field_visibility: {gender: 'only_me'}})
    expect(build(profile).summary).toEqual(['Lyon, France', '34', 'Woman', 'she/her'])
    expect(build(profile, {audience: 'member'}).summary).toEqual(['Lyon, France', '34', 'she/her'])
  })

  it('exports answered prompts with their labels, and leaves skipped ones out', () => {
    expect(build().answers).toEqual([
      {
        question: 'Do you want to live in a city?',
        answer: 'Yes',
        acceptable: ['Yes', 'Maybe'],
        importance: 'Very Important',
        explanation: 'Near a park',
      },
    ])
  })

  it('honours the photo and answer switches', () => {
    const data = build(makeProfile(), {includePhotos: false, includeAnswers: false})
    expect(data.photos).toEqual([])
    expect(data.answers).toEqual([])
  })

  it('narrows to what the chosen audience may see', () => {
    const profile = makeProfile({field_visibility: {diet: 'only_me', bio: 'member'}})
    const everything = build(profile)
    const members = build(profile, {audience: 'member'})
    const everyone = build(profile, {audience: 'public'})

    const keys = (d: typeof everything) => d.sections[0].rows.map((r) => r.key)
    expect(keys(everything)).toContain('diet')
    expect(keys(members)).not.toContain('diet')
    expect(members.bio).toBeDefined()
    expect(everyone.bio).toBeUndefined()
  })

  it('leaves answers out when they are hidden from the audience', () => {
    const profile = makeProfile({field_visibility: {answers: 'connected'}})
    expect(build(profile, {audience: 'member'}).answers).toEqual([])
    expect(build(profile, {audience: 'everything'}).answers).toHaveLength(1)
  })
})

describe('writers', () => {
  it('writes plain text with a link back to the live profile', () => {
    const text = toPlainText(build())
    expect(text).toContain('Jane Doe\nLyon, France, 34, Woman')
    expect(text).toContain('Work: Engineer at Acme')
    expect(text).toContain('Do you want to live in a city?\n  Yes\n  Accepts: Yes, Maybe')
    // Nothing straight after the URL, so a link-detecting app does not swallow a full stop.
    expect(text).toMatch(/Up-to-date profile: https:\/\/\S+\/jane\nExported on November 25, 2026\./)
  })

  it('writes Markdown and escapes what the member typed', () => {
    const md = toMarkdown(build())
    expect(md.startsWith('# Jane Doe\n')).toBe(true)
    expect(md).toContain('## About me')
    expect(md).toContain('[my blog](https://x.org)')
    // The literal asterisks in the bio are text, not emphasis.
    expect(md).toContain('** for \\*more\\***')
    expect(md).toContain('- **Work:** Engineer at Acme')
    expect(md).toContain('- Tea\n- Chess')
  })

  it('puts the other photos right below Details', () => {
    const md = toMarkdown(build())
    const at = (s: string) => md.indexOf(s)
    expect(at('![Jane Doe](https://img/1.jpg)')).toBeLessThan(at('## Details'))
    expect(at('## Details')).toBeLessThan(at('## Photos'))
    expect(at('## Photos')).toBeLessThan(at('## Personality'))
    expect(md).toContain('![](https://img/2.jpg)')
    expect(md).not.toContain('![](https://img/1.jpg)')

    // With Details hidden from the audience, they follow the next section shown.
    const hidden = toMarkdown(
      build(
        makeProfile({
          field_visibility: {
            occupation_title: 'only_me',
            company: 'only_me',
            diet: 'only_me',
            is_smoker: 'only_me',
            height_in_inches: 'only_me',
            connection_goals: 'only_me',
          },
        }),
        {audience: 'member'},
      ),
    )
    expect(hidden).toContain('## Photos')
  })

  it('writes the versioned JSON format', () => {
    const json = toExportJson(build())
    expect(json.$schema).toMatch(/profile-export\/v1$/)
    expect(json.exported_at).toBe(NOW.toISOString())
    expect(json.sections[0].fields[1]).toMatchObject({key: 'work', label: 'Work'})
    expect(json.jsonLd).toMatchObject({'@type': 'Person', name: 'Jane Doe'})
  })
})

describe('space sections', () => {
  const veganProfile = () =>
    makeProfile({
      vegan_since: new Date().getFullYear() - 6,
      vegan_reasons: ['animals', 'health'],
      diet_details: 'No animal *is* food.\nNot one.',
      vegan_activism: 'community',
      vegan_scope: ['food', 'clothing'],
      impact_details: 'I give what I can.',
      impact_since: new Date().getFullYear() - 4,
      impact_giving: '5_to_10',
      spaces: [{space: 'impact', paths: ['time'], verified: false}],
    })

  it('exports both sections with the page’s headings, after the bio', () => {
    const data = build(veganProfile())
    expect(data.spaceSections.map((s) => s.heading)).toEqual([
      "Why I've been vegan for 6 years",
      'Why I take doing good seriously, and how',
    ])
    // The Diet row keeps the diet; how long is in the section's heading, the rest in the section.
    const diet = data.sections[0].rows.find((r) => r.key === 'diet')
    expect(diet).toMatchObject({text: 'Vegan'})
    expect(diet?.details).toBeUndefined()

    const text = toPlainText(data)
    expect(text).toContain(
      "WHY I'VE BEEN VEGAN FOR 6 YEARS\n\nFor the animals and my health\n\nNo animal *is* food.\nNot one.\n\nApplies to: Food · Clothing\nActivism: Involved in the community",
    )
    expect(text).toContain(
      'WHY I TAKE DOING GOOD SERIOUSLY, AND HOW\n\nI give what I can.\n\nThrough: Volunteering\nHow long: for 4 years\nGiving: 5 to 10% of my income',
    )
    expect(text.indexOf('ABOUT ME')).toBeLessThan(text.indexOf('WHY I'))
    expect(text.indexOf('WHY I TAKE')).toBeLessThan(text.indexOf('DETAILS'))
    // The Impact facts are in the section, not a row of Details.
    expect(data.sections[0].rows.map((r) => r.key)).not.toContain('impact')

    const md = toMarkdown(data)
    expect(md).toContain("## Why I've been vegan for 6 years")
    expect(md).toContain('No animal \\*is\\* food.  \nNot one.')
    expect(md).toContain('- **Applies to:** Food · Clothing')

    const html = toHtml(data, {embedPhoto: false})
    expect(html).toContain('<h2>Why I take doing good seriously, and how</h2>')
    expect(html).toContain('<p>No animal *is* food.<br>Not one.</p>')

    const json = toExportJson(data)
    expect(json.space_sections[0]).toEqual({
      key: 'vegan',
      label: "Why I've been vegan for 6 years",
      reasons: 'For the animals and my health',
      words: 'No animal *is* food.\nNot one.',
      facts: [
        {key: 'scope', label: 'Applies to', items: ['Food', 'Clothing']},
        {key: 'activism', label: 'Activism', items: ['Involved in the community']},
      ],
    })
  })

  it('leaves the sections out when their field is hidden from the audience', () => {
    const profile = {
      ...veganProfile(),
      field_visibility: {diet: 'only_me', impact: 'only_me', spaces: 'only_me'},
    }
    expect(build(profile).spaceSections).toHaveLength(2)
    expect(build(profile, {audience: 'member'}).spaceSections).toEqual([])
  })
})

describe('reasons', () => {
  it('offers the share link first only where a link does the job better', () => {
    const sharing = EXPORT_REASONS.filter((r) => REASON_PLANS[r].preferShare)
    expect(sharing).toEqual(['send_to_someone', 'post_elsewhere'])
  })

  it('exports everything for someone leaving', () => {
    expect(REASON_PLANS.leaving.audience).toBe('everything')
  })
})
