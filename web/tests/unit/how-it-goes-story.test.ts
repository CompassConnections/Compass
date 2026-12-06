import {
  MIN_FIRST_MESSAGE_CHARS,
  profileVocabulary,
  referencesProfile,
  requiredReferences,
} from 'common/moderation/first-message'
import {type SpaceSlug} from 'common/spaces'
import {type PublicTestimonial} from 'common/testimonials/testimonials'
import {countBy} from 'lodash'
import {
  NORA_PROFILE_TEXT_EN,
  NORA_PROFILE_TEXT_IMPACT_EN,
  NORA_PROFILE_TEXT_VEGAN_EN,
  SAM_MESSAGE_EN,
  SAM_MESSAGE_IMPACT_EN,
} from 'web/components/home/how-it-goes-story'
import {api} from 'web/lib/api'
import {
  getHomeData,
  homeTestimonialsProps,
  keepLiveSpaceFaces,
  pickHomeMembers,
  pickHomeTestimonial,
} from 'web/lib/home/home-data'

jest.mock('web/lib/api', () => ({api: jest.fn()}))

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

  it('shows everyone once before anyone twice, and nobody twice in one placement', () => {
    // The shape of the consenting members on 2026-11-30: two in no space, two only vegan, two only
    // impact, two in both.
    const spacesOf: Record<number, SpaceSlug[]> = {
      1: [],
      2: [],
      3: ['vegan'],
      4: ['vegan'],
      5: ['impact'],
      6: ['impact'],
      7: ['vegan', 'impact'],
      8: ['vegan', 'impact'],
    }
    const all = Object.entries(spacesOf).map(([id, spaces]) => member(+id, undefined, spaces))
    for (let day = 0; day < all.length; day++) {
      const picked = pickHomeMembers(all, day * DAY, {quote: false})
      const {vegan, impact} = picked.spaceFaces
      const placements = [[picked.hero!], picked.row, vegan, impact]
      for (const p of placements) expect(new Set(p.map((s) => s.id)).size).toBe(p.length)
      expect(picked.row).toHaveLength(5)
      expect(vegan).toHaveLength(4)
      expect(impact).toHaveLength(4)
      // Fourteen places for eight members: each of them appears, and none more than twice, but
      // the hero on a day it is one of the two in both spaces: each space has four members for its
      // four places, so it stands under both as well.
      const counts = countBy(placements.flat(), (s) => s.id)
      expect(Object.keys(counts)).toHaveLength(8)
      for (const [id, count] of Object.entries(counts)) {
        const heroInBoth = +id === picked.hero?.id && spacesOf[+id].length === 2
        expect(count).toBeLessThanOrEqual(heroInBoth ? 3 : 2)
      }
      // Members in no space are in the row, and members of one space under it.
      for (const id of [1, 2]) {
        if (picked.hero?.id !== id) expect(picked.row.map((s) => s.id)).toContain(id)
      }
      for (const id of [3, 4]) {
        if (picked.hero?.id !== id) expect(vegan.map((s) => s.id)).toContain(id)
      }
      for (const id of [5, 6]) {
        if (picked.hero?.id !== id) expect(impact.map((s) => s.id)).toContain(id)
      }
      // A member in both spaces is not put under both while someone else could stand there.
      expect(vegan.every((s) => s.spaces.includes('vegan'))).toBe(true)
      expect(impact.every((s) => s.spaces.includes('impact'))).toBe(true)
    }
  })

  it('shows a member a third time only once every member appears twice', () => {
    const all = [1, 2, 3, 4, 5].map((id) => member(id, undefined, ['vegan', 'impact']))
    const picked = pickHomeMembers(all, 0)
    const shown = [
      picked.hero!,
      picked.quote!,
      ...picked.row,
      ...picked.spaceFaces.vegan,
      ...picked.spaceFaces.impact,
    ]
    // Fifteen places for five members: three times each, every place filled.
    expect(shown).toHaveLength(15)
    expect(Object.values(countBy(shown, (s) => s.id))).toEqual([3, 3, 3, 3, 3])
  })

  it('leaves a place empty rather than show a member a fourth time', () => {
    const all = [1, 2, 3, 4].map((id) => member(id, undefined, ['vegan', 'impact']))
    const picked = pickHomeMembers(all, 0)
    const shown = [
      picked.hero!,
      picked.quote!,
      ...picked.row,
      ...picked.spaceFaces.vegan,
      ...picked.spaceFaces.impact,
    ]
    expect(Math.max(...Object.values(countBy(shown, (s) => s.id)))).toBe(3)
  })

  it('uses up nobody in placements the page does not draw', () => {
    // A space's page: no faces under the spaces, so the row takes the members first.
    const all = [1, 2, 3, 4, 5, 6, 7].map((id) => member(id, undefined, ['vegan']))
    const picked = pickHomeMembers(all, 0, {spaceFaces: false})
    expect(picked.spaceFaces.vegan).toEqual([])
    expect(picked.row.map((s) => s.id)).toEqual([3, 4, 5, 6, 7])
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

  it('is asked for by space on a space’s page, so the person quoted there is one of the space', () => {
    expect(homeTestimonialsProps()).toEqual({placement: 'home'})
    expect(homeTestimonialsProps('vegan')).toEqual({placement: 'home', space: 'vegan'})
  })

  // A space's page used to be built without asking: it quoted a profile whatever testimonials
  // there were. It now asks for the ones set to it, and shows the first.
  it('stands on a space’s page when one is set to that space', async () => {
    const asked: unknown[] = []
    ;(api as jest.Mock).mockImplementation(async (path: string, props: unknown) => {
      if (path !== 'get-testimonials') throw new Error('down')
      asked.push(props)
      return {testimonials: [testimonial(4, 'what the member wrote about Compass')]}
    })

    const home = await getHomeData('vegan')

    expect(asked).toEqual([{placement: 'home', space: 'vegan'}])
    expect(home.testimonial?.id).toBe(4)
  })

  it('leaves a space’s page its profile passage when none is set to that space', async () => {
    ;(api as jest.Mock).mockImplementation(async (path: string) => {
      if (path !== 'get-testimonials') throw new Error('down')
      return {testimonials: []}
    })

    expect((await getHomeData('vegan')).testimonial).toBeNull()
  })

  it('is none when no testimonial has an excerpt', () => {
    expect(pickHomeTestimonial([])).toBeNull()
    expect(pickHomeTestimonial([testimonial(1, null), testimonial(2, '  ')])).toBeNull()
  })
})
