import {formatSpotlightLocation, type PublicSpotlight} from 'common/profiles/spotlights'
import Image from 'next/image'
import Link from 'next/link'
import {type CSSProperties, type ReactNode} from 'react'
import {WriteProfileButton} from 'web/components/home/home-blocks'
import {type HomeContent} from 'web/components/home/home-content'
import {displayTitle, sectionTitle} from 'web/components/widgets/headings'
import {tag as tagClass} from 'web/components/widgets/pill'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * Block 1: the one sentence, its proof, and a real profile to recognise.
 *
 * Two columns from 900px up, text then profile. Stacked below, with the profile first: a phone's
 * first screen opens on a member's face, then the sentence and the button. The order is set in CSS
 * only, so the heading still comes first in the document. No second button and no link to the about page here:
 * a second choice beside the button lowers sign-ups, and the visitor who wants the long version finds
 * it in the navigation.
 */
export function HomeHero(props: {
  content: HomeContent
  member: PublicSpotlight | null
  /**
   * What stands where the sign-up button is, for a signed-in member who has nothing to sign up
   * for: on a space's page, the way to join that space (`JoinPrompt` in `space-page.tsx`).
   */
  action?: ReactNode
  /** The photo is loaded, or has failed to load. The mobile app shows the page then (`useHeroWait`). */
  onPhotoSettled?: () => void
}) {
  const {content, member, action, onPhotoSettled} = props
  const {hero} = content
  return (
    <section
      className={cn(
        // On a phone the photo starts at the top and the gaps are tighter, so the button is on the
        // first screen above the bottom bar.
        'grid items-center gap-6 pb-14 pt-0 sm:gap-8 sm:pt-14 min-[900px]:gap-10 lg:pb-20',
        // A full screen on a desktop, less the 1.5rem `main` leaves above it, with the two columns
        // centred in it: the next block starts at the fold. Not below `lg`, where the columns stack
        // or the bottom bar takes part of the screen.
        'lg:min-h-[calc(100svh-1.5rem)]',
        // The profile column is exactly as wide as the card: 36rem at most, never more than 40% on a
        // narrow window (at 45% the sentence broke onto four lines at 1440px), and on a short one no wider than a card whose photo is 4:3 at the height
        // left (see the photo in `HeroProfile`). The text column stops at 44rem, about what three
        // lines of the sentence fill: past that, a wider window gave its width to empty space
        // between the text and the card (four times the side margin at 125% zoom), where it now
        // goes to the card. The two grow together up to their caps, so the text never gets less
        // than the card.
        // Since the sentence was shortened to "Find a partner and close friends who say what they
        // want." it is two lines, not three, and its first line is 13.1 times the font size wide
        // (802px at the largest). The text column therefore stops at 52rem, and the card takes 35%
        // at most, not 40%: at 40% the text column was 4 to 65px too narrow for that line at every
        // width, and at 36% still 2px too narrow at 1536px, a common laptop width. Two lines from a
        // window about 1510px wide; three below it.
        // That 13.1 was wrong: "who" does not fit on the first line. Measured, the sentence needs
        // 13.87 times the font size to stand on two lines ("Find a partner and close friends" /
        // "who say what they want."), and at 35% for the card it had that only between about 1700
        // and 1900px: three lines on a 1536px laptop and, at the largest size, three again
        // (846px needed, 832 given), with a wide empty band between the short lines and the card.
        // So the card now also gives way to the sentence: its last cap is the row less the gap
        // (2.5rem) and less 14.1 times the headline's size (`--text-hero`, the same clamp the
        // `text-hero` class sets), never under 20rem. The text column gets exactly what two lines
        // take, and stops at 54rem, which is that at the largest size. That gives two lines from a
        // window about 1450px wide with the sidebar open. Below it the card is at its floor, and
        // from 1280px the headline gives way in its turn (see the `h1`).
        member &&
          // The gap between the two is 2.5rem (it was 3.5): the sentence ends a few pixels short of
          // its column, so what is seen between it and the card is already more than the gap.
          // Since 2026-12-24 the 14.1 is `--hero-line`, set below from the page's own sentence: the
          // main page's second line ("where nobody profits while you look.") is wider than its
          // first, 16.19 times the font size, so that page asks for 16.5 and the others keep 14.1.
          // The text column's cap follows it (3.83rem a unit, which is the 54rem above at 14.1).
          'min-[900px]:grid-cols-[minmax(0,calc(var(--hero-line)*3.83rem))_minmax(0,min(36rem,35%,max(20rem,calc((100svh-26rem)*4/3+3rem)),max(20rem,calc(100%_-_2.5rem_-_var(--hero-line)_*_var(--text-hero)))))] min-[900px]:justify-between min-[900px]:gap-10',
      )}
      style={{'--hero-line': hero.headlineLine ?? DEFAULT_HEADLINE_LINE} as CSSProperties}
    >
      {/* A size container, so the headline can be sized against the column's width (`cqw`). */}
      <div className={cn('@container', !member && 'max-w-208')}>
        {/* Without the 24px every h1 gets from globals.css when stacked: under the photo it
            doubled the gap, and the button needs those pixels on a short phone. */}
        {/* From 1280px the headline is never larger than a 14.1th of its column, which is what
            keeps "Find a partner and close friends" on one line and the sentence on two: on a
            1280 to 1440px laptop, where the card is already at its floor, the type goes from 46
            to 40px rather than the sentence to three lines. Not below 1280px: the column there is
            too narrow for two lines at any size worth reading, so it keeps its size and takes three. */}
        <h1
          className={cn(
            displayTitle,
            'mt-0 min-[900px]:mt-6 xl:text-[length:min(var(--text-hero),calc(100cqw/var(--hero-line)))]',
          )}
        >
          <HeroHeadline
            headline={hero.headline}
            mark={hero.headlineMark}
            breakBefore={hero.headlineBreak}
          />
        </h1>
        {/* One step smaller on a phone, where at lead size it ran to four lines and pushed the
            button off the first screen. */}
        {/* 42rem, not 36: under a headline that now fills its column, the narrower paragraph left
            the band beside the card empty. About 70 characters a line at lead size. */}
        {/* The two gaps are one step tighter on a phone since 2026-12-24: the main page's sentence
            and lead are each a line longer there, and with the photo's three points (see
            `HeroProfile`) that keeps the button where the space pages have it, above the bottom bar. */}
        <p className="text-fg mt-4 max-w-2xl text-body sm:mt-6 sm:text-lead">{hero.lead}</p>
        <div className="mt-6 flex flex-col items-start gap-6 sm:mt-8">
          {action ?? <WriteProfileButton space={content.space} />}
          {/* Three facts, each a full sentence: what a visitor would otherwise have to take on trust. */}
          <ul className="list-none pl-0 text-fg-muted space-y-1.5 text-body">
            {hero.facts.map((fact) => (
              <li key={fact} className="border-line-strong border-l-2 pl-3">
                {fact}
              </li>
            ))}
          </ul>
        </div>
      </div>
      {member && (
        <HeroProfile member={member} note={hero.profileNote} onPhotoSettled={onPhotoSettled} />
      )}
    </section>
  )
}

/**
 * How wide the wider of a headline's two lines is, in times the font size, with a little room: the
 * `--hero-line` of the hero. 14.1 is for "Find a partner and close friends" (13.87 measured), the
 * widest line of every space page's sentence. A page whose second line is wider gives its own
 * (`HomeContent['hero']['headlineLine']`).
 */
const DEFAULT_HEADLINE_LINE = 14.1

/**
 * The headline, with a drawn line under the words that carry it ("nobody profits", and on the
 * space pages "suffering of animals" and "take doing good seriously"): one thin
 * gold curve that draws itself from left to right once, a moment after the page is there, and
 * stays. The pen is the one that marks the passages of Nora's profile further down, where a member
 * does say what she wants.
 *
 * The marked words stay on one line (`whitespace-nowrap`), since one curve cannot follow a line
 * break. The line is a picture, hidden from a screen reader, and the text is the same string either
 * way. Its sizes are in `em`, so it follows the headline's size. Without `mark`, or where a
 * translation words the headline otherwise, the headline is plain.
 *
 * `breakBefore` is where the second line starts on a wide screen ("where nobody"): "Find a partner
 * and close friends" / "where nobody profits while you look.", and never "…and close" / "friends
 * where…". With the sentence before this one ("who say what they want.") that second way was 2px
 * wider than the first, and a browser at 125% zoom chose it all the same.
 *
 * The marked words are few on purpose: they cannot wrap, and on a phone the column is about 10.5
 * times the font size wide. "nobody profits while you look" is 13, and put the page 30px wider
 * than a 390px screen; "nobody profits" is 6.5.
 */
function HeroHeadline(props: {headline: string; mark?: string; breakBefore?: string}) {
  const {headline, mark, breakBefore} = props
  const markAt = mark ? headline.indexOf(mark) : -1
  const breakAt = breakBefore ? headline.indexOf(breakBefore) : -1
  // The text up to the mark (all of it without one), with the line break put in from `xl`.
  const lead = markAt < 0 ? headline : headline.slice(0, markAt)
  const broken =
    breakAt > 0 && breakAt <= lead.length ? (
      <>
        {lead.slice(0, breakAt)}
        {/* From `xl` only, where the `h1` is sized so that both halves fit their line. Below, the
            browser breaks the sentence as the width allows. A `br` adds nothing to what a screen
            reader says: the space before it is still there. */}
        <br className="hidden xl:inline" />
        {lead.slice(breakAt)}
      </>
    ) : (
      lead
    )
  if (!mark || markAt < 0) return <>{broken}</>
  return (
    <>
      {broken}
      <span className="relative inline-block whitespace-nowrap">
        {mark}
        {/* Stretched to the words' width: the curve is nearly flat, so stretching it sideways does
            not change how thick it looks. */}
        <svg
          aria-hidden
          viewBox="0 0 540 10"
          preserveAspectRatio="none"
          className="pointer-events-none absolute left-0 top-[calc(100%-0.04em)] h-[0.16em] w-full overflow-visible"
        >
          <path
            d="M4 7 C 130 2, 310 1.5, 536 5.5"
            pathLength={1}
            fill="none"
            strokeWidth={3}
            strokeLinecap="round"
            className="hero-underline stroke-accent"
          />
        </svg>
      </span>
      {headline.slice(markAt + mark.length)}
    </>
  )
}

/**
 * The profile in the hero: a real member's, from the spotlight they agreed to. An excerpt, never the
 * whole profile: a large photo (square, or down to 4:3 on a short window), then name and place, headline and a row of what they care
 * about. No text of their own beyond the headline: the photo is the subject here, and the words are
 * one click away on the profile.
 *
 * Near enough one size whichever member is shown, so the daily change barely moves the layout: the
 * photo is as wide as the card, and the headline is clamped.
 *
 * Below 900px, where it sits above the sentence, it is the photo alone: no card, 39% of the screen's
 * height whatever the phone, and edge to edge on a phone. The card's border and padding cost width
 * and pushed the button off the first screen. The name is not set large on the photo, which is what a
 * profile header looks like; first name, age and city go into the caption with the permission line,
 * small like a newspaper caption, so the face is a specific, checkable person and not a
 * stock photo. The headline and the tags wait on the profile, one tap away.
 *
 * That caption is inside the photo, at its foot over a dark fade, not under it: between the photo
 * and the sentence it took two lines of the first screen and was read before the sentence. The
 * photo and the sentence are what a visitor should see first; the caption is there for whoever
 * looks for it. The two lines it gave back went to the photo (36% of the height before).
 */
function HeroProfile(props: {member: PublicSpotlight; note: string; onPhotoSettled?: () => void}) {
  const {member, note, onPhotoSettled} = props
  const t = useT()
  const location = formatSpotlightLocation(member)
  const nameLine = [member.name, member.age].filter(Boolean).join(', ')
  const tags = member.tags.slice(0, 4)
  // "David, 61, Portland." First name only, as in the row of members further down.
  const caption = [member.name.trim().split(/\s+/)[0], member.age, member.city]
    .filter(Boolean)
    .join(', ')

  const card = (
    <article
      className={cn(
        // The card (`surface`) from 900px only; below, the photo stands alone.
        'min-[900px]:bg-surface min-[900px]:ring-line min-[900px]:rounded-card min-[900px]:ring-1',
        // A size container, so the photo can be sized against the card's inner width (`cqw`).
        'flex w-full flex-col overflow-hidden @container min-[900px]:gap-5 min-[900px]:p-6',
      )}
      data-testid="home-hero-profile"
    >
      {/* The photo first, a square as wide as the card: square so the face is whole. */}
      {/* On a short window it gives up height rather than the card giving up width, down to 4:3: the card stays wide and the gap beside it small. */}
      {/* Stacked above the headline it is 42% of the screen's height (36% on a phone 700px tall or less, never under the floor of 30%), so the face is there on opening and the sentence and button still fit below. */}
      {/* 39% and 33% since 2026-12-24: the main page's sentence takes four lines on a phone, not
          three, and its lead five, not four. */}
      <div className="bg-surface-sunken relative h-[39svh] min-h-48 w-full overflow-hidden sm:rounded-media [@media(max-height:700px)]:h-[33svh] min-[900px]:h-[clamp(75cqw,calc(100svh-26rem),100cqw)]">
        {member.photoUrl && (
          <Image
            src={member.photoUrl}
            alt=""
            fill
            priority
            sizes="(min-width: 900px) 528px, (min-width: 640px) 448px, 100vw"
            className="object-cover object-[center_20%]"
            // `next/image` calls this once the photo is decoded, so it is drawn with the page.
            onLoad={onPhotoSettled}
            onError={onPhotoSettled}
          />
        )}
        {/* Who it is and that they agreed, below 900px: two short lines at the foot of the photo.
            White on a black fade, whatever the theme, because the photo changes daily and may be
            snow there: the fade is 65% black or more behind the text, which keeps it at 4.5:1
            even on a white picture. The text is white at 75%, not full white: at full white on a
            dark photo it was the strongest contrast on the screen and was read before the sentence
            under it. 75% over a 65% fade is as far down as it goes while holding 4.5:1 (4.8 on
            pure white).
            Since then it is white at 50% and set at `caption`, the smallest step of the scale, so
            that the photo and the sentence are seen first. At 50% it is about 5:1 on a dark photo
            and about 3:1 on a white one, under the 4.5:1 of the guidelines: to hold 4.5:1 there
            the fade would have to be 82% black behind the text.
            The crop is anchored near the top, so this strip is shoulders,
            not the face. Its side padding is the page's, so it lines up with the sentence below. */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-black/80 via-black/65 via-60% to-transparent px-4 pb-3 pt-10 text-caption text-white/50 sm:px-6 sm:pb-5 min-[900px]:hidden">
          {caption && <span className="block">{caption}</span>}
          <span className="block">{note}</span>
        </div>
        {/* No focus ring is drawn over the photo any more: below 900px it is not a link (see the
            link in the return below), so nothing here takes focus. While it was one, a ring or
            outline on the link itself was painted under the photo on a phone, where a keyboard
            user would have seen nothing, and was drawn inside the photo instead. */}
      </div>
      <div className="hidden min-w-0 min-[900px]:block">
        <p className={sectionTitle}>{nameLine}</p>
        {location && <p className="text-fg-muted text-small">{location}</p>}
        {member.headline && (
          <p className="text-fg mt-2 line-clamp-2 text-body text-pretty italic">
            “{member.headline}”
          </p>
        )}
      </div>
      {/* Not when stacked: the card sits above the headline there, and every row pushes it down. */}
      {!!tags.length && (
        <ul className="list-none pl-0 hidden flex-wrap gap-1.5 min-[900px]:flex">
          {tags.map((tag) => (
            <li key={tag} className={tagClass}>
              {tag.charAt(0).toUpperCase() + tag.slice(1)}
            </li>
          ))}
        </ul>
      )}
    </article>
  )

  return (
    <div
      className={cn(
        // Above the text when stacked, beside it from 900px.
        'order-first mx-auto w-full max-w-md min-[900px]:order-none',
        // Edge to edge on a phone: out of the page's side padding, whatever it is on this page. On
        // this wrapper rather than the photo, so the link's focus ring goes round the whole photo.
        // (There is no link below 900px any more; the wrapper is still where the width is set.)
        'max-sm:mx-[calc(50%-50vw)] max-sm:w-screen max-sm:max-w-none',
        // From 900px the grid column sets the width (see `HomeHero`). The photo's height is capped at
        // what the first screen leaves for it, so the hero still fits there: 26rem is what the hero
        // holds besides the photo: its padding, the text under the photo and the note.
        'min-[900px]:max-w-none',
      )}
    >
      {/* The card links to the member's profile from 900px only. Below that the photo is a picture,
          not a door: it fills the top of a phone's first screen, where a thumb that starts a scroll
          on it would leave the page before the sentence and the button were read. The link is a
          layer over the card, not a wrapper round it, so that hiding it is CSS alone: a hidden link
          takes no tap, no focus and is not announced, and the photo is one element at every width
          (no second copy to load, nothing swapped after the page renders). */}
      <div className="relative">
        {card}
        {member.username && (
          <Link
            href={`/${member.username}`}
            aria-label={t('home.spotlights.aria', 'Read {name}’s profile', {name: member.name})}
            className="focus-visible:ring-focus absolute inset-0 hidden rounded-card focus:outline-hidden focus-visible:ring-2 focus-visible:ring-offset-2 min-[900px]:block"
          />
        )}
      </div>
      {/* Under the card from 900px, where the card itself says who it is. Below that the note is in
          the photo, with the name (see the fade above). */}
      <p className="text-fg-muted mt-3 hidden text-center text-small text-pretty min-[900px]:block">
        {note}
      </p>
    </div>
  )
}
