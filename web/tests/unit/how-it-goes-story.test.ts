import {
  MIN_FIRST_MESSAGE_CHARS,
  profileVocabulary,
  referencesProfile,
  requiredReferences,
} from 'common/moderation/first-message'
import {type SpaceSlug} from 'common/spaces'
import {type PublicTestimonial} from 'common/testimonials/testimonials'
import {countBy, uniq} from 'lodash'
import {
  NORA_PROFILE_TEXT_COVID_EN,
  NORA_PROFILE_TEXT_EN,
  NORA_PROFILE_TEXT_IMPACT_EN,
  NORA_PROFILE_TEXT_VEGAN_EN,
  SAM_MESSAGE_COVID_EN,
  SAM_MESSAGE_EN,
  SAM_MESSAGE_IMPACT_EN,
} from 'web/components/home/how-it-goes-story'
import {api} from 'web/lib/api'
import {
  getHomeData,
  homeTestimonialsProps,
  keepLiveSpaceFaces,
  keepLiveStoryTestimonials,
  MAX_STORY_EXCERPT_LENGTH,
  pickHomeMembers,
  pickHomeTestimonial,
  pickStoryTestimonials,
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
  ['covid-conscious page', SAM_MESSAGE_COVID_EN, NORA_PROFILE_TEXT_COVID_EN],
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

  // Enough days that every case of a draw comes up (who the hero is, and of which kind).
  const DAYS = Array.from({length: 40}, (_, day) => day * DAY)

  it('draws the members at random each day, the same for every visitor that day', () => {
    const members = [1, 2, 3, 4, 5, 6, 7, 8].map((id) => member(id))
    const monday = pickHomeMembers(members, 10 * DAY + 5)
    expect(pickHomeMembers(members, 10 * DAY + DAY - 1)).toEqual(monday)
    // Over the days everyone is the hero at some point, and the row is not always the same five.
    const picks = DAYS.map((now) => pickHomeMembers(members, now))
    expect(uniq(picks.map((p) => p.hero?.id))).toHaveLength(members.length)
    const rows = picks.map((p) =>
      p.row
        .map((s) => s.id)
        .sort((x, y) => x - y)
        .join(),
    )
    expect(uniq(rows).length).toBeGreaterThan(5)
  })

  it('never shows the hero again in the row while four other members consent', () => {
    for (const count of [5, 6, 7, 12]) {
      // On a space's page and on the main one.
      for (const spaces of [[], ['impact']] as SpaceSlug[][]) {
        const all = Array.from({length: count}, (_, i) => member(i + 1, undefined, spaces))
        for (const now of DAYS) {
          const picked = pickHomeMembers(all, now, {spaceFaces: !spaces.length})
          const row = picked.row.map((s) => s.id)
          expect(row).toHaveLength(Math.min(5, count - 1))
          expect(uniq(row)).toHaveLength(row.length)
          expect(row).not.toContain(picked.hero?.id)
        }
      }
    }
  })

  it('draws the row among the others, never the hero, however few they are', () => {
    const all = [1, 2, 3, 4].map((id) => member(id))
    for (const now of DAYS) {
      const picked = pickHomeMembers(all, now)
      const others = all.map((s) => s.id).filter((id) => id !== picked.hero?.id)
      expect(picked.row.map((s) => s.id).sort((x, y) => x - y)).toEqual(others)
    }
  })

  it('shows a row with whoever consents, however few', () => {
    expect(pickHomeMembers([])).toEqual({
      hero: null,
      row: [],
      spaceFaces: {vegan: [], impact: [], 'covid-conscious': []},
    })
    // One consenting member: the hero, who does not stand in the row as well.
    const one = pickHomeMembers([member(1)])
    expect(one.hero?.id).toBe(1)
    expect(one.row).toEqual([])
    // Three: a hero, and the two others in the row.
    const three = pickHomeMembers([1, 2, 3].map((id) => member(id)))
    expect(three.hero).not.toBeNull()
    expect(three.row).toHaveLength(2)
    expect(three.row.map((s) => s.id)).not.toContain(three.hero?.id)
    expect(pickHomeMembers([1, 2, 3, 4].map((id) => member(id))).row).toHaveLength(3)
  })

  it('never shows a member without a photo', () => {
    const picked = pickHomeMembers([member(1, null), member(2)])
    expect(picked.hero?.id).toBe(2)
  })

  it('shows faces under a space from its first member, and four at most', () => {
    const vegans = (n: number) =>
      Array.from({length: n}, (_, i) => member(i + 1, undefined, ['vegan']))
    expect(pickHomeMembers(vegans(1)).spaceFaces.vegan).toHaveLength(1)
    expect(pickHomeMembers(vegans(2)).spaceFaces.vegan).toHaveLength(2)
    expect(pickHomeMembers(vegans(3)).spaceFaces.vegan).toHaveLength(3)
    expect(pickHomeMembers(vegans(9)).spaceFaces.vegan).toHaveLength(4)
    expect(pickHomeMembers(vegans(9)).spaceFaces.impact).toEqual([])
  })

  it('puts members not already shown higher on the page first under a space', () => {
    // Six members in no space, who fill the row, and five vegans for the four faces: on a day the
    // hero is a vegan, the faces are the four others.
    const all = [
      ...[1, 2, 3, 4, 5, 6].map((id) => member(id)),
      ...[7, 8, 9, 10, 11].map((id) => member(id, undefined, ['vegan'])),
    ]
    let veganHeroes = 0
    for (const now of DAYS) {
      const picked = pickHomeMembers(all, now)
      const faces = picked.spaceFaces.vegan.map((s) => s.id)
      expect(faces).toHaveLength(4)
      expect(faces).not.toContain(picked.hero?.id)
      expect(picked.row.every((s) => !faces.includes(s.id))).toBe(true)
      if (picked.hero!.spaces.includes('vegan')) veganHeroes++
    }
    expect(veganHeroes).toBeGreaterThan(0)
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
    for (const now of DAYS) {
      const picked = pickHomeMembers(all, now)
      const {vegan, impact} = picked.spaceFaces
      const placements = [[picked.hero!], picked.row, vegan, impact]
      for (const p of placements) expect(new Set(p.map((s) => s.id)).size).toBe(p.length)
      expect(picked.row).toHaveLength(5)
      expect(picked.row.map((s) => s.id)).not.toContain(picked.hero?.id)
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
      ...picked.row,
      ...picked.spaceFaces.vegan,
      ...picked.spaceFaces.impact,
    ]
    // Thirteen places for five members (the row is the four who are not the hero): every place
    // filled, three of them three times and nobody once.
    expect(shown).toHaveLength(13)
    expect(Object.values(countBy(shown, (s) => s.id)).sort()).toEqual([2, 2, 3, 3, 3])
  })

  it('leaves a place empty rather than show a member a fourth time', () => {
    const all = [1, 2, 3, 4].map((id) => member(id, undefined, ['vegan', 'impact']))
    const picked = pickHomeMembers(all, 0)
    const shown = [
      picked.hero!,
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
    expect(picked.row).toHaveLength(5)
    expect(picked.row.map((s) => s.id)).not.toContain(picked.hero?.id)
  })

  it('drops faces of a space that are no longer live, and keeps the others however few', () => {
    const faces = {vegan: [1, 2, 3, 4].map((id) => member(id)), impact: [], 'covid-conscious': []}
    expect(keepLiveSpaceFaces(faces, (id) => id !== 4).vegan).toHaveLength(3)
    expect(keepLiveSpaceFaces(faces, (id) => id > 2).vegan).toHaveLength(2)
    expect(keepLiveSpaceFaces(faces, () => false).vegan).toEqual([])
    expect(keepLiveSpaceFaces(undefined, () => true)).toEqual({
      vegan: [],
      impact: [],
      'covid-conscious': [],
    })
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

  it('is asked for by space on a space’s page, so the ones set to that space come first', () => {
    expect(homeTestimonialsProps()).toEqual({placement: 'home'})
    expect(homeTestimonialsProps('vegan')).toEqual({placement: 'home', space: 'vegan'})
  })

  // A space's page used to be built without asking: it quoted a profile whatever testimonials
  // there were. It now asks with its space, and shows the first of the answer: the API puts the
  // ones set to the space first and the others after, so that is its own highest ranked, or the
  // highest ranked of all when it has none.
  it('stands on a space’s page: the first of what the API gives for that space', async () => {
    const asked: unknown[] = []
    ;(api as jest.Mock).mockImplementation(async (path: string, props: unknown) => {
      if (path !== 'get-testimonials') throw new Error('down')
      asked.push(props)
      return {
        testimonials: [
          testimonial(4, 'what the member wrote about Compass'),
          testimonial(2, 'published on the wall'),
        ],
      }
    })

    const home = await getHomeData('vegan')

    expect(asked).toEqual([{placement: 'home', space: 'vegan'}])
    expect(home.testimonial?.id).toBe(4)
  })

  it('leaves the last button alone, with no profile passage, when no testimonial has an excerpt', async () => {
    ;(api as jest.Mock).mockImplementation(async (path: string) => {
      if (path !== 'get-testimonials') throw new Error('down')
      return {testimonials: []}
    })

    const home = await getHomeData('vegan')
    expect(home.testimonial).toBeNull()
    expect(home).not.toHaveProperty('quote')
  })

  it('is none when no testimonial has an excerpt', () => {
    expect(pickHomeTestimonial([])).toBeNull()
    expect(pickHomeTestimonial([testimonial(1, null), testimonial(2, '  ')])).toBeNull()
  })
})

describe('the two testimonials under the story', () => {
  const testimonial = (
    id: number,
    homeExcerpt: string | null = 'what the member wrote',
    username: string | null = `member${id}`,
  ): PublicTestimonial => ({
    id,
    body: 'The whole of what the member wrote about Compass, published on the wall.',
    headline: null,
    rating: null,
    source: 'member',
    createdTime: '2026-11-01T00:00:00.000Z',
    author: {name: `Member ${id}`, username, avatarUrl: null},
    homeExcerpt,
  })
  const ids = (testimonials: PublicTestimonial[]) => testimonials.map((t) => t.id)
  const long = 'a'.repeat(MAX_STORY_EXCERPT_LENGTH + 1)

  it('are the next two after the closing one, in the order of the wall', () => {
    const all = [testimonial(1), testimonial(2), testimonial(3), testimonial(4)]
    expect(ids(pickStoryTestimonials(all, all[0], null))).toEqual([2, 3])
  })

  it('pass over an excerpt that is missing or too long for the place', () => {
    const all = [
      testimonial(1),
      testimonial(2, long),
      testimonial(3, null),
      testimonial(4, 'a'.repeat(MAX_STORY_EXCERPT_LENGTH)),
      testimonial(5),
    ]
    expect(ids(pickStoryTestimonials(all, all[0], null))).toEqual([4, 5])
  })

  it('never quote the member in the hero, and keep one who has no account left', () => {
    const all = [testimonial(1), testimonial(2), testimonial(3, 'short', null), testimonial(4)]
    const hero = {username: 'member2'} as Parameters<typeof pickStoryTestimonials>[2]
    expect(ids(pickStoryTestimonials(all, all[0], hero))).toEqual([3, 4])
  })

  it('are none when there are not two to show', () => {
    const all = [testimonial(1), testimonial(2), testimonial(3, long)]
    expect(pickStoryTestimonials(all, all[0], null)).toEqual([])
  })

  it('show their live words, and go together once one is taken down or loses its excerpt', () => {
    const built = [testimonial(2), testimonial(3)]
    const corrected = testimonial(2, 'a corrected excerpt')
    expect(keepLiveStoryTestimonials(built, [testimonial(3), corrected])).toEqual([
      corrected,
      testimonial(3),
    ])
    expect(keepLiveStoryTestimonials(built, [testimonial(2)])).toEqual([])
    expect(keepLiveStoryTestimonials(built, [testimonial(2), testimonial(3, null)])).toEqual([])
    // A page built before the field existed.
    expect(keepLiveStoryTestimonials(undefined, built)).toEqual([])
  })

  it('come with the page the server builds', async () => {
    ;(api as jest.Mock).mockImplementation(async (path: string) => {
      if (path !== 'get-testimonials') throw new Error('down')
      return {testimonials: [testimonial(1), testimonial(2), testimonial(3)]}
    })
    const home = await getHomeData()
    expect(home.testimonial?.id).toBe(1)
    expect(ids(home.storyTestimonials)).toEqual([2, 3])
  })
})
