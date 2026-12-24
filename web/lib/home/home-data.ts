import {type PublicSpotlight} from 'common/profiles/spotlights'
import {SPACE_SLUGS, type SpaceSlug} from 'common/spaces'
import {type Stats} from 'common/stats'
import {type PublicTestimonial} from 'common/testimonials/testimonials'
import {createRNG, shuffle} from 'common/util/random'
import {DAY_MS} from 'common/util/time'
import {compact, sortBy} from 'lodash'
import {api} from 'web/lib/api'
import {isNativeMobile} from 'web/lib/util/webview'

/**
 * What the home page and the space landing pages are built from (docs/ui-redesign-plan.md, phase 6):
 * the real members who agreed to be shown, and the live numbers.
 *
 * It is read on the server when the page is built, never in the browser on load: a member picked at
 * load would flash in after the text or shift the layout, and would be missing from the HTML a search
 * engine reads. The page is rebuilt on a timer (`HOME_REVALIDATE_SECONDS`), so a member who withdraws
 * consent is gone within that time; the browser also checks the list again and drops anyone no
 * longer in it (`useLiveMembers`), so the wait is a minute in practice.
 */
export type HomeData = {
  /**
   * The profile in the hero: one member drawn at random each day, the same for every visitor.
   * Null: no placement.
   */
  hero: PublicSpotlight | null
  /**
   * The row beside the numbers of "Who's here": other members than the hero's, where enough
   * consent. Empty when too few do to fill it.
   */
  row: PublicSpotlight[]
  /**
   * A few faces under each space of block 5, on the main page only. A space with too few consenting
   * members has an empty list, and its card shows the count alone.
   */
  spaceFaces: Record<SpaceSlug, PublicSpotlight[]>
  /**
   * What a member wrote about Compass, cut for the home page by a moderator (its `homeExcerpt`):
   * the words beside the last sign-up button. Always a testimonial, never a passage of a profile
   * (Martin, 2026-12-09): by then the page has shown profiles twice already. On a space's page it
   * is the highest ranked of those a moderator has set to that space (`homeSpace`), and the highest
   * ranked of all when none is. Null: none has been cut, and the button stands alone.
   */
  testimonial: PublicTestimonial | null
  /**
   * Two short testimonials under the made-up story of block 2, by other members than the closing one
   * (`pickStoryTestimonials`). Always two or none.
   */
  storyTestimonials: PublicTestimonial[]
  stats: Stats | null
}

export const HOME_REVALIDATE_SECONDS = 60 * 60

/**
 * The fewest faces a row is shown with. No floor since 2026-12-14 (Martin): a row is shown with
 * whoever consents, down to one member beside the hero. It was 4 until then, on the view that
 * fewer read as "nobody is here"; set it back above 0 to leave a short row out again.
 */
export const MIN_MEMBER_ROW = 0
export const MAX_MEMBER_ROW = 5

/**
 * The fewest faces shown under a space in block 5 and on `/spaces`. No floor since 2026-12-14
 * (Martin), as for the row: one consenting member of a space is shown under it. It was 3 until then.
 */
export const MIN_SPACE_FACES = 0
export const MAX_SPACE_FACES = 4

const noSpaceFaces = (): Record<SpaceSlug, PublicSpotlight[]> =>
  Object.fromEntries(SPACE_SLUGS.map((slug) => [slug, []])) as unknown as Record<
    SpaceSlug,
    PublicSpotlight[]
  >

/**
 * A page built with nothing: what `getHomeData` returns with the API down, and what a page gets in
 * the mobile app, where `scripts/build_web_view.sh` strips `getStaticProps` from `pages/index.tsx`
 * and no `home` prop arrives at all. The browser then fills the page from the API (`useLiveHome`).
 * One object, so that it is stable across renders.
 */
export const EMPTY_HOME: HomeData = {
  hero: null,
  row: [],
  spaceFaces: noSpaceFaces(),
  testimonial: null,
  storyTestimonials: [],
  stats: null,
}

/** How many times one member may appear on the home page, when there are too few to fill it. */
const MAX_HOME_APPEARANCES = 3

type Placement = {members: PublicSpotlight[]; size: number}

/**
 * Counts how many times each member is shown on a page. `fill` puts into `placement` the members of
 * `candidates` who have appeared fewer than `limit` times and are not in it yet, until it is full
 * or `max` were put, and says how many it put.
 */
const placer = () => {
  const appearances = new Map<number, number>()
  const appear = (s: PublicSpotlight) => appearances.set(s.id, (appearances.get(s.id) ?? 0) + 1)
  const fill = (
    placement: Placement,
    candidates: PublicSpotlight[],
    limit: number,
    max = Infinity,
  ) => {
    let put = 0
    for (const s of candidates) {
      if (placement.members.length >= placement.size || put >= max) return put
      if ((appearances.get(s.id) ?? 0) >= limit) continue
      if (placement.members.some((m) => m.id === s.id)) continue
      placement.members.push(s)
      appear(s)
      put++
    }
    return put
  }
  return {appear, fill}
}
type Fill = ReturnType<typeof placer>['fill']

/** The empty row of faces under each space, with its size: none for a space under the floor. */
const spacePlacements = (members: PublicSpotlight[], shown = true) =>
  Object.fromEntries(
    SPACE_SLUGS.map((slug) => {
      const inSpace = members.filter((s) => s.spaces?.includes(slug)).length
      const size = shown && inSpace >= MIN_SPACE_FACES ? Math.min(MAX_SPACE_FACES, inSpace) : 0
      return [slug, {members: [], size} as Placement]
    }),
  ) as Record<SpaceSlug, Placement>

/**
 * One pass over the faces under the spaces, for members who have appeared fewer than `limit` times:
 * first those in that space alone, then those in several spaces, each under one of them. The home
 * page and `/spaces` both fill them this way, so that two spaces do not show the same faces.
 */
const fillSpaces = (
  spaces: Record<SpaceSlug, Placement>,
  ordered: PublicSpotlight[],
  limit: number,
  fill: Fill,
) => {
  const spacesOf = (s: PublicSpotlight) => s.spaces?.length ?? 0
  for (const slug of SPACE_SLUGS)
    fill(
      spaces[slug],
      ordered.filter((s) => spacesOf(s) === 1 && s.spaces?.includes(slug)),
      limit,
    )
  // One at a time, space by space, so a member in two spaces does not all go to the first.
  let put = 1
  while (put > 0) {
    put = 0
    for (const slug of SPACE_SLUGS)
      put += fill(
        spaces[slug],
        ordered.filter((s) => spacesOf(s) > 1 && s.spaces?.includes(slug)),
        limit,
        1,
      )
  }
}

/** The faces as the page gets them: a space whose faces could not be filled to the floor has none. */
const facesOf = (spaces: Record<SpaceSlug, Placement>) => {
  const faces = noSpaceFaces()
  for (const slug of SPACE_SLUGS)
    if (spaces[slug].members.length >= MIN_SPACE_FACES) faces[slug] = spaces[slug].members
  return faces
}

/**
 * Who goes where today. The hero is drawn at random among the members, and the other placements
 * from the rest in a random order (Martin, 2026-12-09; before, each day took the next member in
 * turn, and the row was always the hero's neighbours in the list). The draw is seeded with the day:
 * it is the same for every visitor and at every rebuild of that day, so nothing changes in front of
 * the reader, and the about page can tell who the home page shows (`pickAboutRow`).
 *
 * The row of "Who's here" never holds the hero while at least `MIN_MEMBER_ROW` other members
 * consent: the same face twice on one page says that these few are all there is. With fewer others
 * than that, the row is drawn among everyone, the hero included, rather than left out. (With the
 * floor at 0, as it is since 2026-12-14, that never happens: the row is the others, however few,
 * and there is none when the hero is the only consenting member.)
 *
 * The placements are filled so that the page shows as many different people as it can
 * (Martin, 2026-11-30). First every member appears once: those in no space fill the row of "Who
 * you'd be joining", those in one space stand under that space, those in several fill what their
 * spaces still lack, and anyone left over fills the row. Only then do the places still empty take
 * a member a second time, and only after that a third. Nobody appears twice in one placement.
 *
 * `shown` says which placements the page draws, so that one it does not draw uses up nobody: the
 * faces under the spaces are on the main page only.
 */
export const pickHomeMembers = (
  spotlights: PublicSpotlight[],
  now = Date.now(),
  shown: {spaceFaces?: boolean} = {},
): Pick<HomeData, 'hero' | 'row' | 'spaceFaces'> => {
  // A face is the point of every placement: a spotlight without a photo is not shown here.
  const members = spotlights.filter((s) => !!s.photoUrl)
  if (!members.length) return {hero: null, row: [], spaceFaces: noSpaceFaces()}
  const day = Math.floor(now / DAY_MS)
  // The day's order: every pass below goes through members in it, so who comes first is drawn daily.
  // Seeded with who the members are as well as with the day: with the day alone, lists in the same
  // order draw the same position, and the main page and each space's page had the same hero.
  const ordered = [...members]
  shuffle(ordered, createRNG(`home-members-${day}-${members.map((s) => s.id).join()}`))
  const hero = ordered[0]
  // Who may stand in the row: everyone but the hero, as long as that leaves enough to make a row.
  const others = ordered.slice(1)
  const forRow = others.length >= MIN_MEMBER_ROW ? others : ordered

  const {appear, fill} = placer()
  appear(hero)

  const rowSize = Math.min(MAX_MEMBER_ROW, forRow.length)
  const row: Placement = {members: [], size: rowSize >= MIN_MEMBER_ROW ? rowSize : 0}
  const spaces = spacePlacements(members, shown.spaceFaces ?? true)
  const inNoSpace = forRow.filter((s) => !s.spaces?.length)

  for (let limit = 1; limit <= MAX_HOME_APPEARANCES; limit++) {
    fill(row, inNoSpace, limit)
    fillSpaces(spaces, ordered, limit, fill)
    fill(row, forRow, limit)
  }

  return {
    hero,
    row: row.members.length >= MIN_MEMBER_ROW ? row.members : [],
    spaceFaces: facesOf(spaces),
  }
}

/**
 * Who stands under each space on `/spaces`, in the day's rotation, so the same member is not always
 * first. The spaces show different people as far as there are any (Martin, 2026-12-09; before, each
 * space took its own first members, and members of both stood under both), by the home page's
 * rule (`fillSpaces`): first the members of that space alone, then the members of several spaces,
 * each under one of them. Only a place still empty after that takes a member who already stands
 * under another space.
 */
const pickSpaceFaces = (members: PublicSpotlight[], day: number) => {
  const start = members.length ? day % members.length : 0
  const ordered = [...members.slice(start), ...members.slice(0, start)]
  const spaces = spacePlacements(members)
  const {fill} = placer()
  // A member stands at most once under each space: as many passes as there are spaces fill
  // every place that can be.
  for (let limit = 1; limit <= SPACE_SLUGS.length; limit++) fillSpaces(spaces, ordered, limit, fill)
  return facesOf(spaces)
}

/**
 * The row as built, if everyone in it is still in the live list, and no row otherwise: a row that
 * has lost a member may have fallen under `MIN_MEMBER_ROW`, and one shrunk in front of the reader
 * would shift the layout. The home page and the about page both show it this way.
 */
export const keepLiveRow = (
  row: PublicSpotlight[],
  stillThere: (id: number) => boolean,
): PublicSpotlight[] => (row.every((s) => stillThere(s.id)) ? row : [])

/**
 * The row of members on the about page: other faces than the home page's, as far as there are any.
 * A visitor who comes from home has just met its members, and the same five again would say that
 * five is all there is.
 *
 * Members the home page does not show today come first, then its hero, and the members of its
 * own row only when nobody else is left to fill a place. So with enough
 * consenting members the two pages share nobody, and with few the row is still full. The size and
 * the floor are the home row's, and the order turns by day like every other placement.
 */
export const pickAboutRow = (
  spotlights: PublicSpotlight[],
  now = Date.now(),
): PublicSpotlight[] => {
  const members = spotlights.filter((s) => !!s.photoUrl)
  const rowSize = Math.min(MAX_MEMBER_ROW, members.length)
  if (!rowSize || rowSize < MIN_MEMBER_ROW) return []
  const home = pickHomeMembers(spotlights, now)
  const inHomeRow = new Set(home.row.map((s) => s.id))
  const elsewhereOnHome = new Set(compact([home.hero]).map((s) => s.id))
  const start = Math.floor(now / DAY_MS) % members.length
  const rotated = [...members.slice(start), ...members.slice(0, start)]
  // 0: not on the home page, 1: its hero, 2: in its row. `sortBy` is stable,
  // so each group keeps the day's order.
  const rank = (s: PublicSpotlight) => (inHomeRow.has(s.id) ? 2 : elsewhereOnHome.has(s.id) ? 1 : 0)
  return sortBy(rotated, rank).slice(0, rowSize)
}

/**
 * The row of members alone, for `getStaticProps` of a page that shows only that (the about page).
 * Its own pick (`pickAboutRow`), with the home row's floor. An empty row when the API cannot be
 * reached: the page is built without it and the browser fills it in (`useLiveMemberRow`).
 */
export const getMemberRow = async (): Promise<PublicSpotlight[]> => {
  const spotlights = await api('get-spotlights', {})
    .then((r) => r.spotlights)
    .catch(() => [] as PublicSpotlight[])
  return pickAboutRow(spotlights)
}

/**
 * The faces under each space alone, for a page that shows only those (`/spaces`). No member is
 * "already shown higher on the page" there, so it is the day's rotation, shared out between the
 * spaces (`pickSpaceFaces`). Empty lists when the API cannot be reached: the page is built without
 * faces and the browser fills them in (`useLiveSpaceFaces`).
 */
export const pickSpaceFacesAlone = (spotlights: PublicSpotlight[], now = Date.now()) =>
  pickSpaceFaces(
    spotlights.filter((s) => !!s.photoUrl),
    Math.floor(now / DAY_MS),
  )

export const getSpaceFaces = async (): Promise<Record<SpaceSlug, PublicSpotlight[]>> => {
  const spotlights = await api('get-spotlights', {})
    .then((r) => r.spotlights)
    .catch(() => [] as PublicSpotlight[])
  return pickSpaceFacesAlone(spotlights)
}

/**
 * Drops from the faces under each space anyone no longer in the live list, and a space's faces
 * altogether when that leaves too few to stand for it.
 */
export const keepLiveSpaceFaces = (
  faces: Record<SpaceSlug, PublicSpotlight[]> | undefined,
  stillThere: (id: number) => boolean,
): Record<SpaceSlug, PublicSpotlight[]> => {
  const kept = noSpaceFaces()
  for (const slug of SPACE_SLUGS) {
    const live = (faces?.[slug] ?? []).filter((s) => stillThere(s.id))
    kept[slug] = live.length >= MIN_SPACE_FACES ? live : []
  }
  return kept
}

/**
 * What a page asks `get-testimonials` for its last block: the ones with an excerpt, and on a space's
 * page those a moderator has set to that space first (the API orders them so, `space`). One
 * function for the build and the browser, so that both ask the same question (and share one cached
 * answer).
 */
export const homeTestimonialsProps = (space?: SpaceSlug) =>
  space ? {placement: 'home' as const, space} : {placement: 'home' as const}

/**
 * The testimonial for the last block: the first that has an excerpt, in the order the API gives.
 * That is the wall's order (featured first, then newest), so featuring one on the wall is also how
 * a moderator picks it for here. For a space's page the ones set to that space come before every
 * other, so the page takes the highest ranked of its own, and the highest ranked of all when it has
 * none.
 */
export const pickHomeTestimonial = (testimonials: PublicTestimonial[]): PublicTestimonial | null =>
  testimonials.find((t) => !!t.homeExcerpt?.trim()) ?? null

/** How many testimonials stand under the story. */
export const STORY_TESTIMONIALS = 2

/**
 * The longest excerpt that may stand under the story: about thirty-five words, five lines on a phone.
 * The page shows and does not explain, so a longer one waits for the last block, which holds sixty.
 */
export const MAX_STORY_EXCERPT_LENGTH = 200

/**
 * The two testimonials under the made-up story: real members, right after the invented ones. The
 * first two with a short excerpt, in the order the API gives, without the one in the last block
 * (`closing`) and without the member in the hero, whose face the reader has just seen.
 *
 * None when there are not two: the block is left out rather than drawn half empty.
 */
export const pickStoryTestimonials = (
  testimonials: PublicTestimonial[],
  closing: PublicTestimonial | null,
  hero: PublicSpotlight | null,
): PublicTestimonial[] => {
  const picked = testimonials
    .filter((t) => {
      const length = t.homeExcerpt?.trim().length ?? 0
      if (!length || length > MAX_STORY_EXCERPT_LENGTH) return false
      if (t.id === closing?.id) return false
      return !hero?.username || t.author?.username !== hero.username
    })
    .slice(0, STORY_TESTIMONIALS)
  return picked.length === STORY_TESTIMONIALS ? picked : []
}

/**
 * The pair as built, in its live copy, and none at all once either has been taken down or lost its
 * excerpt: the same rule as for the row of members (`keepLiveRow`).
 */
export const keepLiveStoryTestimonials = (
  built: PublicTestimonial[] | undefined,
  live: PublicTestimonial[],
): PublicTestimonial[] => {
  const kept = compact((built ?? []).map((b) => live.find((t) => t.id === b.id && t.homeExcerpt)))
  return kept.length === STORY_TESTIMONIALS ? kept : []
}

/**
 * For `getStaticProps`. Every part is optional: a build with the API down still produces the page,
 * without faces or numbers, and the next rebuild fills them in.
 */
export const getHomeData = async (space?: SpaceSlug): Promise<HomeData> => {
  const [spotlights, stats, testimonials] = await Promise.all([
    api('get-spotlights', space ? {space} : {})
      .then((r) => r.spotlights)
      .catch(() => [] as PublicSpotlight[]),
    api('stats', {}).catch(() => null),
    // A space's page asks for its own first: the ones set to it (`homeSpace`), then the others.
    api('get-testimonials', homeTestimonialsProps(space))
      .then((r) => r.testimonials)
      .catch(() => [] as PublicTestimonial[]),
  ])
  const testimonial = pickHomeTestimonial(testimonials)
  // A space's page draws no faces under the spaces, which may then use up no member.
  const members = pickHomeMembers(spotlights, Date.now(), {spaceFaces: !space})
  return {
    ...members,
    testimonial,
    storyTestimonials: pickStoryTestimonials(testimonials, testimonial, members.hero),
    stats,
  }
}

export const getHomeStaticProps = (space?: SpaceSlug) => async () => {
  // The mobile app is a static export (`output: 'export'`), where a page rebuilt on a timer fails the
  // build ("ISR cannot be used with output: export") and members picked on the day of the build
  // would stay in the app until its next release. So nothing is built in: the page starts empty and
  // the browser fills it from the API (`useLiveHome`). The same guard as `/news` and `/testimonials`.
  if (isNativeMobile()) return {props: {home: EMPTY_HOME}}
  return {props: {home: await getHomeData(space)}, revalidate: HOME_REVALIDATE_SECONDS}
}

/**
 * `getStaticProps` of the about page: its row of members (`getMemberRow`), rebuilt on the home
 * page's timer. No row in the mobile app's build, for the reasons given in `getHomeStaticProps`:
 * the browser fills it in (`useLiveMemberRow`).
 */
export const getMemberRowStaticProps = async () => {
  if (isNativeMobile()) return {props: {row: [] as PublicSpotlight[]}}
  return {props: {row: await getMemberRow()}, revalidate: HOME_REVALIDATE_SECONDS}
}

/**
 * `getStaticProps` of `/spaces`: the faces under each space (`getSpaceFaces`), rebuilt on the home
 * page's timer. None in the mobile app's build, as above: the browser fills them in
 * (`useLiveSpaceFaces`).
 */
export const getSpaceFacesStaticProps = async () => {
  if (isNativeMobile()) return {props: {faces: noSpaceFaces()}}
  return {props: {faces: await getSpaceFaces()}, revalidate: HOME_REVALIDATE_SECONDS}
}
