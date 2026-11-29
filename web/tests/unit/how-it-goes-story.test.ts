import {
  MIN_FIRST_MESSAGE_CHARS,
  profileVocabulary,
  referencesProfile,
  requiredReferences,
} from 'common/moderation/first-message'
import {type SpaceSlug} from 'common/spaces'
import {type PublicTestimonial} from 'common/testimonials/testimonials'
import {
  NORA_PROFILE_TEXT_EN,
  NORA_PROFILE_TEXT_IMPACT_EN,
  NORA_PROFILE_TEXT_VEGAN_EN,
  SAM_MESSAGE_EN,
  SAM_MESSAGE_IMPACT_EN,
} from 'web/components/home/how-it-goes-story'
import {keepLiveSpaceFaces, pickHomeMembers, pickHomeTestimonial} from 'web/lib/home/home-data'

// The home page's example shows a first message being written and sent. It must be one the product
// would accept, by the same rules the composer applies: if the minimum length or the profile check
// changes and Sam's message no longer passes, this fails before the page shows a message nobody
// could send.
// The Impact page shows its own passage and its own opening sentence, so it is held to the same rules.
// The Vegan page shows the main message, against a profile where one condition of "Has to match"
// differs (everyone there is vegan), so it is checked against that profile.
describe.each([
  ['main page', SAM_MESSAGE_EN, NORA_PROFILE_TEXT_EN],
  ['vegan page', SAM_MESSAGE_EN, NORA_PROFILE_TEXT_VEGAN_EN],
  ['impact page', SAM_MESSAGE_IMPACT_EN, NORA_PROFILE_TEXT_IMPACT_EN],
])("the home page's example message (%s)", (_page, samMessage, noraProfile) => {
  it('is long enough to be a first message', () => {
    expect(samMessage.trim().length).toBeGreaterThanOrEqual(MIN_FIRST_MESSAGE_CHARS)
  })

  it("answers what Nora's profile says", () => {
    const vocabulary = profileVocabulary(noraProfile)
    // A profile too thin to anchor to asks for nothing, which would make this test pass on nothing.
    expect(requiredReferences(vocabulary)).toBeGreaterThan(0)
    expect(referencesProfile(samMessage, vocabulary)).toBe(true)
  })
})

describe('who the home page shows', () => {
  const member = (
    id: number,
    photoUrl: string | null = 'https://example.com/p.jpg',
    spaces: SpaceSlug[] = [],
  ) => ({
    id,
    name: `Member ${id}`,
    username: `member${id}`,
    age: 30,
    city: 'Lyon',
    country: 'France',
    photoUrl,
    headline: null,
    quote: 'A quote',
    quoteContext: null,
    tags: [],
    capturedTime: '2026-01-01T00:00:00.000Z',
    spaces,
  })
  const DAY = 24 * 60 * 60 * 1000

  it('takes the next member each day, the same for every visitor that day', () => {
    const members = [1, 2, 3].map((id) => member(id))
    const monday = pickHomeMembers(members, 10 * DAY + 5)
    expect(pickHomeMembers(members, 10 * DAY + DAY - 1).hero).toEqual(monday.hero)
    expect(pickHomeMembers(members, 11 * DAY).hero).not.toEqual(monday.hero)
  })

  it('leaves a placement out rather than fill it', () => {
    expect(pickHomeMembers([])).toEqual({
      hero: null,
      row: [],
      quote: null,
      spaceFaces: {vegan: [], impact: []},
    })
    // Three consenting members: a hero and a quote, and no row of three.
    expect(pickHomeMembers([1, 2, 3].map((id) => member(id))).row).toEqual([])
    expect(pickHomeMembers([1, 2, 3, 4].map((id) => member(id))).row).toHaveLength(4)
  })

  it('never shows a member without a photo', () => {
    const picked = pickHomeMembers([member(1, null), member(2)])
    expect(picked.hero?.id).toBe(2)
  })

  it('shows faces under a space only from three of its members, and four at most', () => {
    const vegans = (n: number) =>
      Array.from({length: n}, (_, i) => member(i + 1, undefined, ['vegan']))
    expect(pickHomeMembers(vegans(2)).spaceFaces.vegan).toEqual([])
    expect(pickHomeMembers(vegans(3)).spaceFaces.vegan).toHaveLength(3)
    expect(pickHomeMembers(vegans(9)).spaceFaces.vegan).toHaveLength(4)
    expect(pickHomeMembers(vegans(9)).spaceFaces.impact).toEqual([])
  })

  it('puts members not already shown higher on the page first under a space', () => {
    // Day 0: member 1 is the hero, 2 the quote, 3 to 7 the row; 8 to 11 appear nowhere else.
    const shown = [1, 2, 3, 4, 5, 6, 7].map((id) =>
      member(id, undefined, id === 1 ? ['vegan'] : []),
    )
    const unseen = [8, 9, 10, 11].map((id) => member(id, undefined, ['vegan']))
    const picked = pickHomeMembers([...shown, ...unseen], 0)
    expect(picked.hero?.id).toBe(1)
    expect(picked.spaceFaces.vegan.map((s) => s.id).sort((x, y) => x - y)).toEqual([8, 9, 10, 11])
  })

  it('drops faces of a space that are no longer live, and the space once under three', () => {
    const faces = {vegan: [1, 2, 3, 4].map((id) => member(id)), impact: []}
    expect(keepLiveSpaceFaces(faces, (id) => id !== 4).vegan).toHaveLength(3)
    expect(keepLiveSpaceFaces(faces, (id) => id > 2).vegan).toEqual([])
    expect(keepLiveSpaceFaces(undefined, () => true)).toEqual({vegan: [], impact: []})
  })
})

describe('the testimonial beside the last sign-up button', () => {
  const testimonial = (id: number, homeExcerpt: string | null): PublicTestimonial => ({
    id,
    body: 'The whole of what the member wrote about Compass, published on the wall.',
    headline: null,
    rating: null,
    source: 'member',
    createdTime: '2026-11-01T00:00:00.000Z',
    author: null,
    homeExcerpt,
  })

  it('is the first one a moderator has cut an excerpt from, in the order of the wall', () => {
    const picked = pickHomeTestimonial([
      testimonial(1, null),
      testimonial(2, 'what the member wrote about Compass'),
      testimonial(3, 'published on the wall'),
    ])
    expect(picked?.id).toBe(2)
  })

  it('is none when no testimonial has an excerpt', () => {
    expect(pickHomeTestimonial([])).toBeNull()
    expect(pickHomeTestimonial([testimonial(1, null), testimonial(2, '  ')])).toBeNull()
  })
})
