import {getTranslationMethod} from 'common/translate'
import {getDetailRows, getPersonalityRows} from 'web/lib/profile/profile-details'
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

describe('reasons', () => {
  it('offers the share link first only where a link does the job better', () => {
    const sharing = EXPORT_REASONS.filter((r) => REASON_PLANS[r].preferShare)
    expect(sharing).toEqual(['send_to_someone', 'post_elsewhere'])
  })

  it('exports everything for someone leaving', () => {
    expect(REASON_PLANS.leaving.audience).toBe('everything')
  })
})
