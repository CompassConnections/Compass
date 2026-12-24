import {type SpaceSlug} from 'common/spaces'
import {type ReactNode, useLayoutEffect, useMemo} from 'react'
import {
  LastCall,
  MembersSay,
  RelyOnIt,
  SpacesBlock,
  WhosHere,
} from 'web/components/home/home-blocks'
import {useHomeContent} from 'web/components/home/home-content'
import {HomeHero} from 'web/components/home/home-hero'
import {HomeLoadingAnimation} from 'web/components/home/home-loading-animation'
import {HowItGoes} from 'web/components/home/how-it-goes'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {homeWaitsForHero, useHeroWait} from 'web/hooks/use-hero-wait'
import {
  type HomeData,
  homeTestimonialsProps,
  keepLiveRow,
  keepLiveSpaceFaces,
  keepLiveStoryTestimonials,
  pickHomeMembers,
  pickHomeTestimonial,
  pickStoryTestimonials,
} from 'web/lib/home/home-data'
import {cn} from 'web/lib/util/cn'

/**
 * The container of the home page and the space landing pages, shared with what must line up with
 * them (the join box above a space page). Content up to 89rem wide: on a wide screen the old 72rem
 * left the hero in a narrow middle band, with a third of the width empty around it. A side margin of
 * 2.5rem from `lg` (4rem with the page's own padding), so that where the window is narrower than
 * the cap (a 1536px screen, or 1920 at 125%) the card and the text do not run to the window's edge.
 * The footer matches these edges with `SiteFooter wide`.
 */
export const homeContainer = 'mx-auto w-full max-w-376 px-1 sm:px-2 lg:px-10'

/**
 * The home page for a visitor, and each space's landing page (docs/ui-redesign-plan.md, phase 6).
 *
 * Its role (make a visitor want to join in thirty seconds, by showing and not explaining), and what
 * belongs on the about page or on `/how-it-works` instead, are in docs/page-roles.md: read it before
 * adding a block or a paragraph here.
 *
 * Seven blocks, in this order: the one sentence with a real profile beside it; the example of how it
 * goes; what two members say; who is here; why it can be relied on; the spaces; the last call. A
 * space's page is the same seven with that space's content (`space`), except that the list of spaces
 * gives way to how the space keeps its promise: a visitor who arrives there should feel the page was
 * made for them, so it does not present the other spaces or the general directory.
 *
 * `home` is what the server picked when the page was built: the members shown and the numbers.
 *
 * In the mobile app nothing is picked at build time, and the page is held back behind the loading
 * mark until its photo is there (`useHeroWait`).
 */
export function HomePage(props: {
  home: HomeData
  space?: SpaceSlug
  /** Takes the place of the hero's sign-up button (see `HomeHero`). */
  heroAction?: ReactNode
  /**
   * Told whether the page is held back for its photo. For a caller that draws the loading mark
   * itself (`/`, which has one for all its states); without it the mark is drawn here.
   */
  onWaitingChange?: (waiting: boolean) => void
}) {
  const {space, heroAction, onWaitingChange} = props
  const {home, answered} = useLiveHome(props.home, space)
  const {waiting, hero, onPhotoSettled} = useHeroWait({
    waits: homeWaitsForHero(props.home),
    hero: home.hero,
    answered,
  })
  // Before the paint, so that the caller's mark goes in the same frame as the page comes.
  useLayoutEffect(() => onWaitingChange?.(waiting), [waiting])
  const content = useHomeContent(home.stats, space)

  return (
    <>
      {waiting && !onWaitingChange && <HomeLoadingAnimation />}
      <div className={cn(homeContainer, waiting && 'hidden')}>
        {/* There but hidden while it is waited for, so that it is the photo on the page itself that
            loads. */}
        <HomeHero
          content={content}
          member={hero}
          action={heroAction}
          onPhotoSettled={onPhotoSettled}
        />
        {/* Not there yet, rather than hidden: the story measures where it stands when it mounts, and
            these blocks' pictures would compete with the one being waited for. */}
        {!waiting && (
          <>
            <HowItGoes content={content.howItGoes} />
            <MembersSay testimonials={home.storyTestimonials} />
            <WhosHere content={content.whosHere} row={home.row} space={space} />
            <RelyOnIt stats={home.stats} />
            {space ? (
              <></>
            ) : (
              // <HomeBlock id="rules">
              //   <SpaceRules space={space} landing />
              // </HomeBlock>
              <SpacesBlock stats={home.stats} faces={home.spaceFaces} />
            )}
            <LastCall content={content.lastCall} testimonial={home.testimonial} space={space} />
          </>
        )}
      </div>
    </>
  )
}

/**
 * The page's members and numbers, kept honest after the build. The served HTML holds whoever was
 * picked when the page was last rebuilt; the browser asks again and drops a member who has since
 * withdrawn their consent or left, without waiting for the next rebuild. Nobody is *added* this way:
 * swapping a face in after the text has rendered is exactly the flash the server-side pick avoids.
 * The one exception is a build that had nothing (the API was down): then the browser's answer is all
 * there is, and it fills the page.
 *
 * `answered` is whether the browser has its answer about the members, or has failed to get one.
 */
function useLiveHome(
  built: HomeData,
  space: SpaceSlug | undefined,
): {home: HomeData; answered: boolean} {
  const {data: live, error} = useAPIGetter('get-spotlights', space ? {space} : {})
  const {data: stats} = useAPIGetter('stats', {})
  // The testimonial beside the last button; on a space's page, one set to that space where there
  // is one. The same rule as for the faces: one that a moderator has since taken down, or whose
  // excerpt was removed, goes within the minute, and none is put in after the page has rendered.
  // (One taken off this space only stays until the next rebuild: it is still one the page may show.)
  const {data: liveTestimonials} = useAPIGetter('get-testimonials', homeTestimonialsProps(space))

  const home = useMemo((): HomeData => {
    // `built.testimonial` is absent, not null, in a page built before the field existed.
    const builtTestimonial = built.testimonial ?? null
    const builtEmpty = !built.hero && !built.row.length && !builtTestimonial
    const testimonial = !liveTestimonials
      ? builtTestimonial
      : builtEmpty
        ? pickHomeTestimonial(liveTestimonials.testimonials)
        : // The live copy of the same one, so a corrected excerpt shows too.
          (liveTestimonials.testimonials.find((t) => t.id === builtTestimonial?.id) ?? null)
    // The two under the story, by the same rule. Absent in a page built before the field existed.
    const builtStory = built.storyTestimonials ?? []
    const storyTestimonials = liveTestimonials
      ? keepLiveStoryTestimonials(builtStory, liveTestimonials.testimonials)
      : builtStory

    if (!live)
      return {...built, testimonial, storyTestimonials, stats: built.stats ?? stats ?? null}
    if (builtEmpty) {
      const members = pickHomeMembers(live.spotlights, Date.now(), {spaceFaces: !space})
      return {
        ...members,
        testimonial,
        storyTestimonials: pickStoryTestimonials(
          liveTestimonials?.testimonials ?? [],
          testimonial,
          members.hero,
        ),
        stats: stats ?? built.stats,
      }
    }
    const stillThere = (id: number) => live.spotlights.some((s) => s.id === id)
    return {
      hero: built.hero && stillThere(built.hero.id) ? built.hero : null,
      // A row that has lost a member may no longer be a row.
      row: keepLiveRow(built.row, stillThere),
      // A page built before this field existed has none; the next rebuild fills it.
      spaceFaces: keepLiveSpaceFaces(built.spaceFaces, stillThere),
      testimonial,
      storyTestimonials,
      stats: built.stats ?? stats ?? null,
    }
  }, [built, live, stats, liveTestimonials])

  return {home, answered: !!live || !!error}
}
