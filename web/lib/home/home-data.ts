import {type PublicSpotlight} from 'common/profiles/spotlights'
import {SPACE_SLUGS, type SpaceSlug} from 'common/spaces'
import {type Stats} from 'common/stats'
import {type PublicTestimonial} from 'common/testimonials/testimonials'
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
  /** The profile in the hero: one member per day, the same for every visitor. Null: no placement. */
  hero: PublicSpotlight | null
  /** The row beside the numbers of "Who's here". Empty when too few members consent to fill it. */
  row: PublicSpotlight[]
  /** The member whose words sit beside the last sign-up button. */
  quote: PublicSpotlight | null
  /**
   * A few faces under each space of block 5, on the main page only. A space with too few consenting
   * members has an empty list, and its card shows the count alone.
   */
  spaceFaces: Record<SpaceSlug, PublicSpotlight[]>
  /**
   * What a member wrote about Compass, cut for the home page by a moderator (its `homeExcerpt`).
   * Where there is one it takes the place of `quote` beside the last sign-up button; on the main
   * page only, since a space's page quotes a member of the space. Null: none has been cut.
   */
  testimonial: PublicTestimonial | null
  stats: Stats | null
}

export const HOME_REVALIDATE_SECONDS = 60 * 60

/** A row of fewer faces than this reads as "nobody is here"; the placement is left out, not filled. */
export const MIN_MEMBER_ROW = 4
export const MAX_MEMBER_ROW = 5

/** Faces under a space in block 5: fewer than three read as "nobody is in it", and are left out. */
export const MIN_SPACE_FACES = 3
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
  quote: null,
  spaceFaces: noSpaceFaces(),
  testimonial: null,
  stats: null,
}

/**
 * Who goes where today. Each day takes the next member in turn for the hero, so no single person
 * becomes the face of Compass and nothing rotates in front of the reader. The row and the quote
 * follow on from the hero, so with enough consenting members the three placements differ, and with
 * few the same members appear in more than one.
 */
export const pickHomeMembers = (
  spotlights: PublicSpotlight[],
  now = Date.now(),
): Pick<HomeData, 'hero' | 'row' | 'quote' | 'spaceFaces'> => {
  // A face is the point of every placement: a spotlight without a photo is not shown here.
  const members = spotlights.filter((s) => !!s.photoUrl)
  if (!members.length) return {hero: null, row: [], quote: null, spaceFaces: noSpaceFaces()}
  const day = Math.floor(now / DAY_MS)
  const at = (offset: number) => members[(day + offset) % members.length]
  const rowSize = Math.min(MAX_MEMBER_ROW, members.length)
  const picked = {
    hero: at(0),
    row: rowSize >= MIN_MEMBER_ROW ? Array.from({length: rowSize}, (_, i) => at(i + 2)) : [],
    quote: at(1),
  }
  const shown = new Set([picked.hero, picked.quote, ...picked.row].map((s) => s.id))
  return {...picked, spaceFaces: pickSpaceFaces(members, shown, day)}
}

/**
 * Who stands under each space. Members not already shown higher on the page come first, so a
 * visitor scrolling down meets new faces; the ones already shown fill in only when a space has too
 * few others. Rotated by day like the hero, so the same member is not always first.
 */
const pickSpaceFaces = (members: PublicSpotlight[], shown: Set<number>, day: number) => {
  const faces = noSpaceFaces()
  for (const slug of SPACE_SLUGS) {
    const inSpace = members.filter((s) => s.spaces?.includes(slug))
    if (inSpace.length < MIN_SPACE_FACES) continue
    const start = day % inSpace.length
    const rotated = [...inSpace.slice(start), ...inSpace.slice(0, start)]
    const ordered = [
      ...rotated.filter((s) => !shown.has(s.id)),
      ...rotated.filter((s) => shown.has(s.id)),
    ]
    faces[slug] = ordered.slice(0, MAX_SPACE_FACES)
  }
  return faces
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
 * Members the home page does not show today come first, then its hero and the member it quotes,
 * and the members of its own row only when nobody else is left to fill a place. So with enough
 * consenting members the two pages share nobody, and with few the row is still full. The size and
 * the floor are the home row's, and the order turns by day like every other placement.
 */
export const pickAboutRow = (
  spotlights: PublicSpotlight[],
  now = Date.now(),
): PublicSpotlight[] => {
  const members = spotlights.filter((s) => !!s.photoUrl)
  const rowSize = Math.min(MAX_MEMBER_ROW, members.length)
  if (rowSize < MIN_MEMBER_ROW) return []
  const home = pickHomeMembers(spotlights, now)
  const inHomeRow = new Set(home.row.map((s) => s.id))
  const elsewhereOnHome = new Set(compact([home.hero, home.quote]).map((s) => s.id))
  const start = Math.floor(now / DAY_MS) % members.length
  const rotated = [...members.slice(start), ...members.slice(0, start)]
  // 0: not on the home page, 1: its hero or the member it quotes, 2: in its row. `sortBy` is stable,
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
 * "already shown higher on the page" there, so it is the day's rotation and nothing else. Empty
 * lists when the API cannot be reached: the page is built without faces and the browser fills them
 * in (`useLiveSpaceFaces`).
 */
export const pickSpaceFacesAlone = (spotlights: PublicSpotlight[], now = Date.now()) =>
  pickSpaceFaces(
    spotlights.filter((s) => !!s.photoUrl),
    new Set(),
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
 * The testimonial for the last block: the first that has an excerpt, in the wall's order (featured
 * first, then newest), so featuring one on the wall is also how a moderator picks it for here.
 */
export const pickHomeTestimonial = (testimonials: PublicTestimonial[]): PublicTestimonial | null =>
  testimonials.find((t) => !!t.homeExcerpt?.trim()) ?? null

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
    // Not asked for on a space's page, which never shows one.
    space
      ? ([] as PublicTestimonial[])
      : api('get-testimonials', {placement: 'home'})
          .then((r) => r.testimonials)
          .catch(() => [] as PublicTestimonial[]),
  ])
  return {...pickHomeMembers(spotlights), testimonial: pickHomeTestimonial(testimonials), stats}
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
