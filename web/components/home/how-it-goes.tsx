import {MIN_FIRST_MESSAGE_CHARS} from 'common/moderation/first-message'
import {sum} from 'lodash'
import {ChevronDownIcon} from 'lucide-react'
import {type ReactNode, useEffect, useRef, useState} from 'react'
import {Button} from 'web/components/buttons/button'
import {MessageBubble} from 'web/components/chat/message-bubble'
import {TypingIndicator} from 'web/components/chat/typing-indicator'
import {FilterChip} from 'web/components/filters/filter-chip'
import {HomeBlock} from 'web/components/home/home-blocks'
import {type HomeContent} from 'web/components/home/home-content'
import {
  SAM_ID,
  type Story,
  type StorySection,
  useStory,
} from 'web/components/home/how-it-goes-story'
import {MessageLengthMeter} from 'web/components/messaging/message-length-meter'
import {ProfileAvatar} from 'web/components/profile/profile-avatar'
import ProfilePhotoCarousel from 'web/components/profile/profile-photo-carousel'
import {MediaTile} from 'web/components/profile/profile-photos'
import ProfilePrimaryInfo from 'web/components/profile/profile-primary-info'
import {Section} from 'web/components/profile/section'
import {ProfileConnectionGoals} from 'web/components/profile-about'
import {ProfilePreview} from 'web/components/profile-grid'
import {SpaceLabels} from 'web/components/spaces/space-labels'
import {fieldBox} from 'web/components/widgets/form-field'
import {sectionTitle} from 'web/components/widgets/headings'
import {Input} from 'web/components/widgets/input'
import {useSafeLayoutEffect} from 'web/hooks/use-safe-layout-effect'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * Block 2, "How it goes": search, read a profile, write, get a reply. It takes over what the screen
 * recording in the old hero was showing, and carries the positioning: what is particular about
 * Compass is how members write to each other, so the page shows an exchange instead of describing one.
 *
 * It is built from the real components, given made-up data: the search field, the filter chips, the
 * result card, the rows at the top of a profile (place, age and gender, the "Looking for" row), the
 * profile's sections and its photo strip, the length meter of the composer and the conversation
 * bubbles are the ones a signed-in member sees. Only the motion between the steps is written for this page,
 * so the example cannot drift from the product.
 *
 * Two renderings of the same four scenes:
 *  - `Stills`: four pictures, one per step, each at its last frame. This is what the server sends,
 *    what a reader without JavaScript gets, and what stays under `prefers-reduced-motion`.
 *  - `ScrollStory`: one stage that stays in place while the reader scrolls, its content moving from
 *    one frame to the next. Mounted in the browser once motion is known to be welcome.
 */
export function HowItGoes({content}: {content: HomeContent['howItGoes']}) {
  const story = useStory(content.variant)
  const animated = useMotionWelcome()
  return (
    <HomeBlock id="how-it-goes" className="pb-10 sm:pb-14">
      <h2 className={sectionTitle}>{content.heading}</h2>
      {animated ? (
        <ScrollStory story={story} content={content} />
      ) : (
        <Stills story={story} content={content} />
      )}
      {/*<p className="text-fg-muted mt-6 text-small">{content.disclaimer}</p>*/}
    </HomeBlock>
  )
}

/** True in a browser whose reader has not asked for less motion. False on the server and before. */
function useMotionWelcome() {
  const [welcome, setWelcome] = useState(false)
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setWelcome(!query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return welcome
}

// ─── The frames ───────────────────────────────────────────────────────────────

/**
 * The frames of the story, in order, and where on the scroll each one starts (0 to 4, one unit per
 * step). The stage is a function of the frame alone, so scrolling back up plays it in reverse.
 */
const FRAMES = {
  searchEmpty: 0,
  // Almost at once: the stage has already been in view, empty, for the screen of scroll that brings
  // it into place, and the first scroll after that has to change something. At 0.3 it changed
  // nothing for 0.4 of a screen, and visitors took the stage for a video that had not started.
  searchTyped: 0.04,
  searchResults: 0.6,
  profileOpen: 1,
  // Read to the end, down to the photos under the bio, every passage Sam answers marked on the way.
  // Its place in the order only: where the reading ends on the scroll depends on how long her
  // profile is at this width, and is measured (`storyLayout`).
  profileRead: 1.8,
  // The message box rises, and the profile behind it goes back up to the passage it answers.
  composerOpen: 2,
  composerTyping: 2.2,
  messageSent: 2.8,
  // Nora's dots before each of her messages, as Sam would see them: his own have none.
  replyTyping: 2.9,
  reply: 3.1,
  answer: 3.4,
  linkTyping: 3.48,
  link: 3.65,
  closing: 3.85,
} as const
type Frame = keyof typeof FRAMES
const FRAME_ORDER = Object.keys(FRAMES) as Frame[]
const STEP_COUNT = 4
/**
 * How much of the page's scroll each step takes, in screen heights. The steps are not equal: each
 * gets what its scene needs. Step 2 is not here, since it is not counted in screens: her profile
 * moves under the stage at the pace of the page, a pixel for a pixel of scroll, so the step is as
 * long as the profile is (`storyLayout`). Until 2026-11-30 the four steps were equal (1.4 screens
 * each) and the profile, twice as tall as the room it had, went by about twice as fast as the page;
 * Martin asked for the pace of a normal page instead, so the length is now felt as a length.
 *
 * To tune by hand: a larger number is more scroll for that step, so its scene plays more slowly.
 * The search has the least to show (a word and a few cards), the message and the conversation are
 * read as they come.
 */
const SEARCH_SCREENS = 1
const WRITE_SCREENS = 1.4
const REPLY_SCREENS = 1.4
/** The last frame of each step: what its still picture shows. */
const STEP_LAST_FRAME: Frame[] = ['searchResults', 'profileRead', 'composerTyping', 'closing']
/**
 * Where a click on a step's caption scrolls to, in progress units: late in the step, once its scene
 * has played out (the cards all in, the profile well into its text, the message typed, the reply
 * and the link). Step 2's is a share of the reading (`READING_LANDING`), which has no fixed place
 * in the step.
 */
const STEP_LANDING = [0.97, undefined, 2.75, 3.92]
const READING_LANDING = 0.7

/** The frame at `progress`; `profileRead` is where the reading ends in this layout. */
const frameAt = (progress: number, profileRead: number): Frame =>
  [...FRAME_ORDER]
    .reverse()
    .find((frame) => progress >= (frame === 'profileRead' ? profileRead : FRAMES[frame])) ??
  'searchEmpty'

const reached = (frame: Frame, at: Frame) => FRAMES[frame] >= FRAMES[at]

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const smooth = (x: number) => x * x * (3 - 2 * x)

/**
 * Step 2, in the order the scroll meets it. The profile opens over the first stretch, as the results
 * fade under it. The reading then waits for `READING_PAUSE_PX` more of the page's scroll before the
 * text starts to move (Martin's request in docs/positioning.md): the visitor gets the top of her
 * profile, photo, name, headline, tags and what she is looking for, still, the way a real one opens.
 * In pixels rather than screens, so the pause is the same flick on a phone and on a tall screen.
 * Then the reading, a pixel of profile for a pixel of scroll, down to the photos under the bio; and
 * the last of it stays for a moment before the message box rises.
 *
 * To tune by hand: the opening lasts `OPENING_SCREENS` of a screen (0.14 is about 125px on a 900px
 * screen), the pause `READING_PAUSE_PX` pixels, and the hold at the end `READ_HOLD_SCREENS` of a
 * screen. None of them is taken from the reading any more: the step grows by what they ask, and the
 * page's height and the captions' jumps follow.
 */
const OPENING_FROM = FRAMES.profileOpen
const OPENING_SCREENS = 0.14
const READING_PAUSE_PX = 160
const READ_HOLD_SCREENS = 0.2

/**
 * The story laid out on the scroll for one screen and one profile: how many pixels each step takes,
 * and where step 2's own moments fall, in progress units (1 to 2).
 */
type Layout = {
  stepPx: number[]
  /** The profile is open. */
  openingTo: number
  /** The pause is over and the text starts to move. */
  readingFrom: number
  /** The text has reached its end. */
  profileRead: number
}

/**
 * `screen` is the height of the screen and `overflow` how far the profile runs past the stage: the
 * distance the reading has to cover, and so the scroll it is given.
 */
const storyLayout = (screen: number, overflow: number): Layout => {
  const opening = OPENING_SCREENS * screen
  const hold = READ_HOLD_SCREENS * screen
  const read = opening + READING_PAUSE_PX + overflow + hold
  return {
    stepPx: [SEARCH_SCREENS * screen, read, WRITE_SCREENS * screen, REPLY_SCREENS * screen],
    openingTo: 1 + opening / read,
    readingFrom: 1 + (opening + READING_PAUSE_PX) / read,
    profileRead: 2 - hold / read,
  }
}

/** The story's progress, 0 to 4, at `px` of the track scrolled, and back. */
const progressAtPx = (px: number, stepPx: number[]) => {
  let left = Math.max(0, px)
  for (let i = 0; i < STEP_COUNT; i++) {
    if (left <= stepPx[i]) return stepPx[i] > 0 ? i + left / stepPx[i] : i
    left -= stepPx[i]
  }
  return STEP_COUNT
}
const pxAtProgress = (progress: number, stepPx: number[]) => {
  const step = Math.min(STEP_COUNT - 1, Math.floor(progress))
  return sum(stepPx.slice(0, step)) + (progress - step) * stepPx[step]
}

const stepLanding = (i: number, layout: Layout) =>
  STEP_LANDING[i] ??
  layout.readingFrom + READING_LANDING * (layout.profileRead - layout.readingFrom)

/**
 * How long the stage holds still at the end, in pixels of scroll, once the story has played out and
 * its closing line ("Most couples get to this months later.") is there: the track is this much
 * taller than the story needs, so the last picture stays for that much more scroll before the page
 * moves on. Without it the line appeared as the stage was about to leave.
 */
const END_PAUSE_PX = 150
const openingProgress = (progress: number, openingTo: number) =>
  clamp01((progress - OPENING_FROM) / (openingTo - OPENING_FROM))

/**
 * Where the profile column sits, in pixels scrolled from its top, at `progress`: the one continuous
 * motion of the stage. From the pause to `profileRead` the text moves with the scroll, as it would
 * under a finger, down to the photos under the bio; as the message box rises it goes back up to
 * `anchorY`, the passage Sam's message answers.
 */
const profileOffset = (progress: number, layout: Layout, overflow: number, anchorY: number) => {
  const {readingFrom, profileRead} = layout
  if (progress < FRAMES.composerOpen)
    return clamp01((progress - readingFrom) / (profileRead - readingFrom)) * overflow
  const back = smooth(
    clamp01((progress - FRAMES.composerOpen) / (FRAMES.composerTyping - FRAMES.composerOpen)),
  )
  return overflow + (anchorY - overflow) * back
}

/** A marked passage gets its mark once the reading has brought it this far up the stage. */
const MARK_LINE = 0.55

/** Room left between the marked passage and the top of the message box, in pixels. */
const MARK_CLEARANCE_PX = 16

/**
 * Where the profile column rests while Sam writes, in pixels scrolled from its top: at the start of
 * the section marked `anchor`, or further down if the message box (`coverHeight` tall, at the foot
 * of the stage) would otherwise hide the passage marked in it or after it. Measured from the elements, so it
 * holds at any width, in any language and as the message box grows with the text typed into it.
 */
function restingOffset(column: HTMLElement, coverHeight: number) {
  const stageHeight = column.parentElement?.clientHeight ?? 0
  const overflow = Math.max(0, column.scrollHeight - stageHeight)
  const section = column.querySelector<HTMLElement>('[data-story-anchor]')
  if (!section) return overflow
  const sectionY = section.offsetTop - parseFloat(getComputedStyle(column).paddingTop)
  // The first passage marked from this section on: it may be in a section after it.
  const mark = Array.from(column.querySelectorAll<HTMLElement>('mark')).find(
    (m) => m.offsetTop >= section.offsetTop,
  )
  const markY = mark
    ? mark.offsetTop + mark.offsetHeight + MARK_CLEARANCE_PX - (stageHeight - coverHeight)
    : 0
  return Math.min(overflow, Math.max(sectionY, markY))
}

/** Where in step 1 the result cards come in, one after the other, following the scroll. */
const CARDS_IN_FROM = 0.45
const CARDS_IN_TO = 0.95

/**
 * How far result card `i` of `count` has come in, 0 to 1. Each card takes a slice of the scroll and
 * the slices overlap, so the list builds up under the reader's scroll rather than playing on its own.
 */
const cardProgress = (progress: number, i: number, count: number, from = CARDS_IN_FROM) => {
  const span = CARDS_IN_TO - from
  const each = span / (1 + (count - 1) * 0.5)
  const start = from + i * each * 0.5
  return Math.min(1, Math.max(0, (progress - start) / each))
}

// ─── The scenes ───────────────────────────────────────────────────────────────

/** The box every scene is drawn in: one size from the first frame to the last, so nothing shifts. */
const stageClass =
  'bg-page ring-line relative h-128 w-full overflow-hidden rounded-card ring-1 sm:h-136'

/** Layers fade and move with the same easing, and only by opacity and transform. */
const layerMotion =
  'transition-[opacity,transform] duration-(--duration-slow) ease-out will-change-[opacity,transform]'

function SearchScene(props: {
  story: Story
  typed: string
  narrowed: boolean
  showCards: boolean
  /**
   * In the scroll story: receives the result cards, whose opacity and position the stage then sets
   * from the scroll itself. Without it (the still pictures) the cards are drawn per `showCards`.
   */
  cardRef?: (i: number, el: HTMLDivElement | null) => void
}) {
  const {story, typed, narrowed, showCards, cardRef} = props
  const count = narrowed && story.search.after ? story.search.after : story.search.before
  return (
    <div className="relative flex h-full flex-col gap-3 p-4 sm:p-5">
      {/* More results than fit: the list fades out at the foot of the stage. */}
      <div
        aria-hidden
        className="from-page pointer-events-none absolute inset-x-0 bottom-0 z-20 h-14 bg-linear-to-t to-transparent"
      />
      {/* The real search field, read-only: nothing here is typed by the visitor. */}
      <Input
        searchIcon
        readOnly
        tabIndex={-1}
        aria-hidden
        value={typed}
        onChange={() => {}}
        placeholder={story.searchPlaceholder}
      />
      <div className="flex flex-wrap gap-2">
        {story.chips.map((chip) => (
          <FilterChip key={chip} label={chip} />
        ))}
      </div>
      <p className="text-fg-muted text-small tabular-nums">{count}</p>
      <div className="flex min-h-0 flex-1 flex-col gap-2.5">
        {story.cards.map((profile, i) => (
          <div
            key={profile.user_id}
            ref={cardRef && ((el) => cardRef(i, el))}
            className={cn(
              cardRef
                ? 'will-change-[opacity,transform]'
                : [layerMotion, showCards ? 'opacity-100' : 'translate-y-3 opacity-0'],
            )}
            style={cardRef ? undefined : {transitionDelay: showCards ? `${i * 90}ms` : '0ms'}}
          >
            <ProfilePreview
              profile={profile}
              compatibilityScore={undefined}
              hasStar={false}
              refreshStars={async () => {}}
              displayOptions={{cardSize: 'small'}}
              space={story.variant === 'impact' ? 'impact' : undefined}
              inert
              photoPanel
            />
          </div>
        ))}
      </div>
    </div>
  )
}

/** A paragraph with one passage marked, as if by the reader. */
function MarkedText(props: {text: string; highlight?: string; marked: boolean}) {
  const {text, highlight, marked} = props
  const at = highlight ? text.indexOf(highlight) : -1
  if (!highlight || at < 0) return <>{text}</>
  return (
    <>
      {text.slice(0, at)}
      <mark
        className={cn(
          'text-fg rounded-detail transition-colors duration-(--duration-slow)',
          marked ? 'bg-accent-soft' : 'bg-transparent',
        )}
      >
        {highlight}
      </mark>
      {text.slice(at + highlight.length)}
    </>
  )
}

/**
 * The number of each marked passage in reading order, per section: `text` for the paragraph's,
 * `items` for each list item's. Numbered over the whole profile, so a still that starts at the
 * anchor marks the same passages as the animation.
 */
function numberMarks(sections: StorySection[]) {
  let next = 0
  return sections.map((section) => ({
    text: section.highlight ? next++ : undefined,
    items: (section.items ?? []).map((item) => (item.highlight ? next++ : undefined)),
  }))
}

function ProfileScene(props: {
  story: Story
  /** How many of the marked passages show their mark, in reading order. */
  marks: number
  /** Receives the scrolling column, so the stage can move it with the reader's scroll. */
  scrollRef?: (el: HTMLDivElement | null) => void
  /**
   * For a still picture: the profile as it stands while Sam writes, scrolled to the section marked
   * `anchor`. Drawn from that section on, so the picture is positioned by the passage itself and
   * not by a guessed share of the profile's height.
   */
  fromAnchor?: boolean
}) {
  const {story, marks, scrollRef, fromAnchor} = props
  const {nora} = story
  const photos = nora.photo_urls ?? []
  const numbers = numberMarks(story.sections)
  const first = fromAnchor
    ? Math.max(
        0,
        story.sections.findIndex((s) => s.anchor),
      )
    : 0
  const isMarked = (n: number | undefined) => n !== undefined && n < marks
  return (
    <div className="bg-surface relative h-full overflow-hidden">
      {/* The text runs on above and below the stage: it fades at both edges, never cut mid-line. */}
      <div
        aria-hidden
        className="from-surface pointer-events-none absolute inset-x-0 top-0 z-10 h-8 bg-linear-to-b to-transparent"
      />
      <div
        aria-hidden
        className="from-surface pointer-events-none absolute inset-x-0 bottom-0 z-10 h-14 bg-linear-to-t to-transparent"
      />
      {/* `relative`: the stage measures the marks and the anchor from this column's top. The foot
          pads past the fade, so read to the end the photos stand clear of it. */}
      <div
        ref={scrollRef}
        className="relative space-y-6 p-5 pb-16 sm:p-6 sm:pb-16"
        data-profile-scroll
      >
        {!fromAnchor && <ProfileTop story={story} />}
        {story.sections.slice(first).map((section, i) => {
          const n = numbers[first + i]
          return (
            <div key={section.title} data-story-anchor={section.anchor || undefined}>
              <Section title={section.title}>
                {section.text && (
                  <p className="text-fg-muted text-body">
                    <MarkedText
                      text={section.text}
                      highlight={section.highlight}
                      marked={isMarked(n.text)}
                    />
                  </p>
                )}
                {section.items && (
                  <ul className="text-fg-muted marker:text-fg-subtle list-disc space-y-2 pl-5 text-body">
                    {section.items.map((item, j) => (
                      <li key={j}>
                        {item.label && (
                          <span className="text-fg font-semibold">{item.label}: </span>
                        )}
                        <MarkedText
                          text={item.text}
                          highlight={item.highlight}
                          marked={isMarked(n.items[j])}
                        />
                      </li>
                    ))}
                  </ul>
                )}
              </Section>
            </div>
          )
        })}
        {/* The rest of her photos, under the bio as the real profile shows them: the same strip. */}
        <ProfilePhotoCarousel urls={photos.slice(1)} />
      </div>
    </div>
  )
}

/**
 * The top of her profile, as the real one draws it at this width (`ProfileHero` when its band is
 * split): the name and the line under it beside her first photo, then the headline, the tags and
 * what she is looking for. The rows are the real components; only the name is set a size smaller,
 * since the stage is a picture of a page and not the page.
 */
function ProfileTop({story}: {story: Story}) {
  const {nora} = story
  const photo = nora.photo_urls?.[0]
  return (
    <header className="flex flex-col gap-5">
      <div className="flex items-start gap-5 sm:gap-8">
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <p className="font-heading text-fg text-headline font-normal tracking-tight">
            {nora.user.name}
          </p>
          <ProfilePrimaryInfo profile={nora} />
          {/* The fit, under the line that files her. */}
          <p className="border-line text-fg w-fit rounded-full border px-3 py-1 text-small">
            {story.fit}
          </p>
        </div>
        {photo ? (
          <div className="border-line relative aspect-square w-28 flex-none overflow-hidden rounded-card border sm:w-44">
            <MediaTile url={photo} sizes="(max-width: 768px) 30vw, 200px" />
          </div>
        ) : (
          <ProfileAvatar profile={nora} sizePx={64} />
        )}
      </div>
      {/* The headline as `ProfileHero` sets it, the opening quote hung into the margin. */}
      <p
        className="font-heading text-fg text-title max-w-[52ch] font-normal italic leading-normal"
        // Hangs the opening quote mark outside the text block. Local to this one line of type.
        style={{textIndent: '-0.38em'}}
      >
        “{nora.headline}”
      </p>
      <SpaceLabels spaces={nora.spaces} />
      {!!nora.keywords?.length && (
        <div className="flex flex-wrap gap-x-6 gap-y-2.5">
          {nora.keywords.map((tag) => (
            <span key={tag} className="text-fg-muted text-small">
              {tag}
            </span>
          ))}
        </div>
      )}
      <ProfileConnectionGoals profile={nora} />
    </header>
  )
}

/** The message box under the profile: the text being written, and the meter of the real composer. */
export function ComposerScene(props: {story: Story; text: string}) {
  const {story, text} = props
  const t = useT()
  const longEnough = text.length >= MIN_FIRST_MESSAGE_CHARS
  return (
    <div className="bg-surface border-line flex flex-col gap-3 rounded-t-card border-t p-4 shadow-overlay sm:p-5">
      <p className="text-fg text-small font-medium">{story.composerPlaceholder}</p>
      <div className={cn(fieldBox, 'text-fg min-h-28 px-4 py-3 text-body')}>
        {/* The text in a span of its own, and the caret hidden rather than taken out: both stay in the
            page while the scroll writes and unwrites the message. A browser translating the page puts
            `<font>` elements in place of text nodes and can move what is beside them, so having React
            take either out made `removeChild` throw, and the visitor landed on "Something went wrong"
            (COMPASS-9P). As the only child of a span, the text is written over whatever is there. */}
        <span>{text}</span>
        {/* A caret while there is still text to come; none once the message is whole. */}
        <span
          aria-hidden
          className={cn(
            'bg-fg ml-px h-4 w-px animate-pulse align-middle',
            text.length < story.samMessage.length ? 'inline-block' : 'hidden',
          )}
        />
      </div>
      <MessageLengthMeter charCount={text.length} />
      <div className="flex justify-end">
        <Button color="primary" size="sm" disabled={!longEnough} tabIndex={-1} aria-hidden>
          {t('send_message.button_label', 'Message')}
        </Button>
      </div>
    </div>
  )
}

function ConversationScene(props: {
  story: Story
  shown: number
  /** Nora is writing her next message: the real chat's dots, where it will appear. */
  typing?: boolean
}) {
  const {story, shown, typing = false} = props
  return (
    <div className="flex h-full flex-col">
      {/* The bar of a conversation, as a messaging app draws it: who you are talking to. */}
      <div className="bg-surface border-line flex shrink-0 items-center gap-3 border-b px-4 py-3 sm:px-5">
        <ProfileAvatar profile={story.nora} sizePx={32} />
        <p className="text-fg text-body font-semibold">{story.nora.user.name}</p>
      </div>
      {/* The first message sits at the top, under the bar. Reversed, so that on a stage too short
          for the four messages it is the end of the conversation that stays in view, as in a real
          one scrolled to its last message; the auto margin puts them at the top when they fit. */}
      <div className="flex min-h-0 flex-1 flex-col-reverse overflow-hidden">
        <div className="mb-auto flex flex-col p-4 sm:p-5">
          {story.conversation.map((chat, i) => {
            const isMe = chat.userId === SAM_ID
            return (
              <ChatRow key={chat.id} shown={i < shown}>
                {/* The gap above every message but the first is inside the row, so that a message
                    not sent yet takes no room at all, gap included. */}
                <div
                  className={cn(
                    'group flex items-end gap-2',
                    isMe && 'flex-row-reverse',
                    i > 0 && 'pt-2',
                  )}
                >
                  {/* No picture beside a message, as in a conversation between two people: the bar
                      above says who it is with. */}
                  <div className="max-w-[85%]">
                    <MessageBubble chat={chat} isMe={isMe} />
                  </div>
                </div>
              </ChatRow>
            )
          })}
          {/* Always there, shown or not, so the dots fade in and out like the messages do. */}
          <ChatRow shown={typing}>
            <div className="pt-2">
              <TypingIndicator typers={[story.nora.user]} />
            </div>
          </ChatRow>
        </div>
      </div>
    </div>
  )
}

/**
 * One row of the conversation, a message or the typing dots. It takes its room as it comes in and
 * gives it back as it goes, fading in place both ways, so scrolling back up plays the conversation
 * in reverse: the last message fades where it stands and the rows close up under it.
 *
 * A message not sent yet takes no room, as in a real conversation: the ones after it arrive under
 * the last, and on a short stage push the first up under the bar. That used to be done by taking a
 * hidden message out of the flow (`absolute`, at the top of the conversation). Position cannot be
 * animated, so a message that was being hidden jumped to the top at once and faded out there, over
 * the first message: a flash on every message when scrolling back. The room is now a grid row
 * going from `1fr` to `0fr`, which can be animated and stays in the flow.
 */
function ChatRow(props: {shown: boolean; children: ReactNode}) {
  const {shown, children} = props
  return (
    <div
      className={cn(
        'grid transition-[grid-template-rows,opacity,transform] duration-(--duration-slow) ease-out',
        shown
          ? 'grid-rows-[1fr] opacity-100'
          : 'pointer-events-none translate-y-3 grid-rows-[0fr] opacity-0',
      )}
    >
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  )
}

// ─── Stills ───────────────────────────────────────────────────────────────────

function StepCaption(props: {index: number; caption: string; active?: boolean}) {
  const {index, caption, active = true} = props
  return (
    <p
      className={cn(
        'flex gap-3 text-lead transition-colors duration-(--duration-base)',
        active ? 'text-fg' : 'text-fg-subtle',
      )}
    >
      {/* Numbered because the content is a sequence: one step leads to the next. */}
      <span className="font-heading tabular-nums">{index + 1}</span>
      <span className={cn(active && 'font-medium')}>{caption}</span>
    </p>
  )
}

function StillScene({story, frame}: {story: Story; frame: Frame}): ReactNode {
  if (frame === 'searchResults')
    return <SearchScene story={story} typed={story.search.keyword} narrowed showCards />
  // From the top, so it reads as the top of a real profile; step 3's picture is the one scrolled to
  // the passages Sam answers.
  if (frame === 'profileRead') return <ProfileScene story={story} marks={Infinity} />
  if (frame === 'composerTyping') return <ComposerStill story={story} />
  return <ConversationScene story={story} shown={story.conversation.length} />
}

/**
 * Step 3's picture: the message box at the foot of the profile it answers, which stays behind it,
 * drawn from the section Sam's question is about. Once in the browser the profile is moved up as
 * far as the stage does it in the animation (`restingOffset`), so the marked passage clears the
 * message box at any width; without JavaScript it starts at that section's heading.
 */
function ComposerStill({story}: {story: Story}) {
  const columnRef = useRef<HTMLDivElement | null>(null)
  const coverRef = useRef<HTMLDivElement>(null)
  useSafeLayoutEffect(() => {
    const place = () => {
      const column = columnRef.current
      if (!column) return
      const y = restingOffset(column, coverRef.current?.offsetHeight ?? 0)
      column.style.transform = `translate3d(0, ${-y}px, 0)`
    }
    place()
    // Again once the web fonts are in: they change where the lines break.
    void document.fonts?.ready.then(place)
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [story])
  return (
    <div className="relative h-full">
      <ProfileScene
        story={story}
        marks={Infinity}
        fromAnchor
        scrollRef={(el) => {
          columnRef.current = el
        }}
      />
      {/* `z-20`: above the profile's own fades (`z-10`), which would otherwise wash over it. */}
      <div ref={coverRef} className="absolute inset-x-0 bottom-0 z-20">
        <ComposerScene story={story} text={story.samMessage} />
      </div>
    </div>
  )
}

function Stills({story, content}: {story: Story; content: HomeContent['howItGoes']}) {
  return (
    <>
      <ol className="list-none pl-0 mt-8 grid gap-x-8 gap-y-12 lg:grid-cols-2">
        {STEP_LAST_FRAME.map((frame, i) => (
          <li key={frame} className="flex flex-col gap-4">
            <StepCaption index={i} caption={content.captions[i]} />
            {/* A picture of the interface, not the interface: nothing in it can be used. */}
            <div className={stageClass} inert aria-hidden>
              <StillScene story={story} frame={frame} />
            </div>
          </li>
        ))}
      </ol>
      <p className="font-heading text-fg mt-10 text-title">{content.closing}</p>
    </>
  )
}

// ─── The scroll-driven stage ──────────────────────────────────────────────────

/**
 * Where the two texts of the story are typed, in progress units: the keyword in step 1, before the
 * cards come in, and Sam's message in step 3, finished before it is sent. Each character follows the
 * scroll, so stopping mid-word stops the typing and scrolling back up takes the letters back off.
 */
const KEYWORD_TYPING: [number, number] = [FRAMES.searchTyped, 0.42]
const MESSAGE_TYPING: [number, number] = [FRAMES.composerTyping, 2.72]
const typedCount = (progress: number, [from, to]: [number, number], length: number) =>
  Math.round(Math.min(1, Math.max(0, (progress - from) / (to - from))) * length)

function ScrollStory({story, content}: {story: Story; content: HomeContent['howItGoes']}) {
  const trackRef = useRef<HTMLDivElement>(null)
  const profileScrollRef = useRef<HTMLDivElement | null>(null)
  const cardRefs = useRef<(HTMLDivElement | null)[]>([])
  const searchLayerRef = useRef<HTMLDivElement>(null)
  const profileLayerRef = useRef<HTMLDivElement>(null)
  const composerLayerRef = useRef<HTMLDivElement>(null)
  const [frame, setFrame] = useState<Frame>('searchEmpty')
  const [step, setStep] = useState(0)
  // Read by the scroll loop, which is set up once: the texts can change after it, with the language.
  const storyRef = useRef(story)
  storyRef.current = story
  const [keywordCount, setKeywordCount] = useState(0)
  const [messageCount, setMessageCount] = useState(0)
  const [marks, setMarks] = useState(0)
  const screenRef = useRef<HTMLDivElement>(null)
  // Where everything falls on the scroll, for this screen and this profile. Read by the scroll
  // loop and by the captions' jumps; the track's height is the same layout, as state, since it is
  // drawn.
  const layoutRef = useRef<Layout>(storyLayout(0, 0))
  const [trackHeight, setTrackHeight] = useState<number>()

  useEffect(() => {
    let raf = 0
    let eased = 0
    let target = 0

    // The layout depends on how tall the screen is and how long her profile is at this width, in
    // this language, with its photos in: measured, and measured again when either changes.
    const layOut = () => {
      const column = profileScrollRef.current
      // The screen's height from an element of `100vh`, not `window.innerHeight`: on a phone that
      // one changes as the address bar slides away, and the track would change height (and the
      // story jump) in the middle of a scroll.
      const screen = screenRef.current?.offsetHeight || window.innerHeight
      const stageHeight = column?.parentElement?.clientHeight ?? 0
      const overflow = column ? Math.max(0, column.scrollHeight - stageHeight) : 0
      const layout = storyLayout(screen, overflow)
      layoutRef.current = layout
      // One screen the stage is pinned on, plus each step's scroll, plus the pause on the last
      // picture.
      setTrackHeight(Math.round(screen + sum(layout.stepPx) + END_PAUSE_PX))
    }

    const measure = () => {
      const track = trackRef.current
      if (!track) return
      target = progressAtPx(-track.getBoundingClientRect().top, layoutRef.current.stepPx)
      if (!raf) raf = requestAnimationFrame(tick)
    }

    // Progress follows the scroll and eases toward it, so it neither jumps when a step boundary is
    // crossed nor lags behind the finger.
    const tick = () => {
      eased += (target - eased) * 0.18
      if (Math.abs(target - eased) < 0.002) eased = target
      // Frames change rarely, so React re-renders rarely: the state setters bail out on an equal value.
      const layout = layoutRef.current
      setFrame(frameAt(eased, layout.profileRead))
      setStep(Math.min(STEP_COUNT - 1, Math.floor(eased)))
      const texts = storyRef.current
      setKeywordCount(typedCount(eased, KEYWORD_TYPING, texts.search.keyword.length))
      setMessageCount(typedCount(eased, MESSAGE_TYPING, texts.samMessage.length))
      // The one continuous motion, written straight to the element: the profile under the reader.
      const column = profileScrollRef.current
      if (column) {
        const stageHeight = column.parentElement?.clientHeight ?? 0
        const overflow = Math.max(0, column.scrollHeight - stageHeight)
        // Measured from the passage itself, so the profile can grow or change language and the
        // message box still rises under the words it answers.
        const anchorY = restingOffset(column, composerLayerRef.current?.offsetHeight ?? 0)
        const y = profileOffset(eased, layout, overflow, anchorY)
        column.style.transform = `translate3d(0, ${-y}px, 0)`
        // Each passage is marked as the reading brings it up the stage, as a reader marks what
        // they mean to answer; read to the end, all of them are.
        const passed =
          eased >= layout.profileRead
            ? Infinity
            : eased < layout.readingFrom
              ? 0
              : Array.from(column.querySelectorAll<HTMLElement>('mark')).filter(
                  (mark) => mark.offsetTop - y < stageHeight * MARK_LINE,
                ).length
        setMarks(passed)
      }
      // The profile opening over the results, also with the scroll, so it plays backwards scrolling
      // up exactly as it played forwards. Past the opening the inline style is cleared and the
      // layers' classes hold the same end state.
      const search = searchLayerRef.current
      const profile = profileLayerRef.current
      if (search && profile) {
        // Held by the scroll from the top of the story until the profile is open and its class
        // says so, not only while the opening is under way. Before, the inline style was cleared
        // the moment the scroll left the opening, on the assumption that the classes already held
        // the same end state. They do only once React has re-rendered the new frame, and that
        // comes later than this tick (it is a deferred update, and this is a heavy tree): for
        // those few frames the profile's class still said "shown", with its transition back on.
        // Scrolling up, the profile faded out with the scroll, then came back at full size for a
        // moment and shrank away (seen in a screen recording, about 100ms). Now nothing is let go
        // on the way up, and on the way down only once the class has caught up, so the opening
        // plays backwards exactly as it played forwards. Past `messageSent` the classes take the
        // profile away themselves, and the style is let go whatever they say.
        const shownByClass = profile.classList.contains('opacity-100')
        const held = eased < layout.openingTo || (eased < FRAMES.messageSent && !shownByClass)
        const o = openingProgress(eased, layout.openingTo)
        for (const el of [search, profile]) el.style.transition = held ? 'none' : ''
        // The results only fade: they stay where they are while the profile opens over them.
        // (They used to shrink by 3% as well, which read as the whole frame moving.)
        search.style.opacity = held ? String(1 - o) : ''
        profile.style.opacity = held ? String(o) : ''
        profile.style.transform = held ? `scale(${0.9 + 0.1 * o})` : ''
      }
      // The result cards, likewise: each comes in with the scroll, and goes back out scrolling up.
      const cards = cardRefs.current
      // Where nothing is typed (a space's page, where everyone already shares the keyword) the
      // cards start where the typing would have, so the first scroll changes something there too.
      const cardsFrom = texts.search.keyword ? CARDS_IN_FROM : KEYWORD_TYPING[0]
      cards.forEach((card, i) => {
        if (!card) return
        const p = cardProgress(eased, i, cards.length, cardsFrom)
        card.style.opacity = String(p)
        card.style.transform = `translate3d(0, ${(1 - p) * 12}px, 0)`
      })
      raf = eased === target ? 0 : requestAnimationFrame(tick)
    }

    const layOutAndMeasure = () => {
      layOut()
      measure()
    }
    layOutAndMeasure()
    window.addEventListener('scroll', measure, {passive: true})
    window.addEventListener('resize', layOutAndMeasure)
    // Her profile grows as its photos and the web fonts come in, and changes with the language.
    const profileSize = new ResizeObserver(layOutAndMeasure)
    if (profileScrollRef.current) profileSize.observe(profileScrollRef.current)
    return () => {
      window.removeEventListener('scroll', measure)
      window.removeEventListener('resize', layOutAndMeasure)
      profileSize.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [])

  // The inverse of `measure`: the window scroll at which the story reaches the step's landing.
  const goToStep = (i: number) => {
    const track = trackRef.current
    if (!track) return
    const layout = layoutRef.current
    const trackTop = track.getBoundingClientRect().top + window.scrollY
    window.scrollTo({
      top: trackTop + pxAtProgress(stepLanding(i, layout), layout.stepPx),
      behavior: 'smooth',
    })
  }

  const at = (f: Frame) => reached(frame, f)
  const keyword = story.search.keyword.slice(0, keywordCount)
  const narrowed = keywordCount === story.search.keyword.length
  const message = story.samMessage.slice(0, messageCount)
  const bubbles = at('link') ? 4 : at('answer') ? 3 : at('reply') ? 2 : at('messageSent') ? 1 : 0

  const showProfile = at('profileOpen') && !at('messageSent')
  const showComposer = at('composerOpen') && !at('messageSent')

  return (
    // The track is what gives the reader room to scroll while the stage stays put: the scroll each
    // step takes (`storyLayout`), on top of the one screen the stage is pinned on.
    <div
      ref={trackRef}
      className="relative mt-6"
      // Layout arithmetic, from the measured layout. For the one frame before it is measured, the
      // same sum with her profile taken as two screens long.
      style={{
        height:
          trackHeight ??
          `calc(${(1 + SEARCH_SCREENS + OPENING_SCREENS + 2 + READ_HOLD_SCREENS + WRITE_SCREENS + REPLY_SCREENS) * 100}vh + ${READING_PAUSE_PX + END_PAUSE_PX}px)`,
      }}
    >
      {/* One screen tall and nothing else: the layout reads the screen's height from it. */}
      <div
        ref={screenRef}
        aria-hidden
        className="pointer-events-none invisible absolute top-0 left-0 h-[100vh] w-0"
      />
      <div className="sticky top-0 flex h-[100svh] flex-col justify-center gap-5 py-4 lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-center lg:gap-12">
        {/* On a phone the list is always two lines of caption tall, whatever the current step's
            takes: the stage is centred with it, so a caption of one line (step 1) followed by one of
            two (step 2) moved the card down as the profile opened. A one-line caption sits at the
            foot of that room, next to the card. From the tokens, so it follows the type scale. No
            space between the items there: only one is shown, and the margin of a hidden neighbour
            made the list 8px taller on every step but the last. */}
        <ol className="list-none pl-0 max-lg:flex max-lg:min-h-[calc(2*var(--text-lead)*var(--text-lead--line-height))] max-lg:flex-col max-lg:justify-end lg:space-y-5">
          {content.captions.map((caption, i) => (
            // On a phone only the current step's sentence is shown above the stage; the list would
            // push the stage off the screen.
            <li key={caption} className={cn(i !== step && 'max-lg:hidden')}>
              {/* Each step is a way in: a click scrolls the page to where its scene has played. */}
              <button
                type="button"
                onClick={() => goToStep(i)}
                aria-current={i === step ? 'step' : undefined}
                className="focus-visible:ring-focus w-full cursor-pointer rounded-detail text-left focus:outline-hidden focus-visible:ring-2"
              >
                <StepCaption index={i} caption={caption} active={i === step} />
              </button>
            </li>
          ))}
        </ol>
        <div>
          {/* A picture of the interface, not the interface: nothing in it can be focused or used. */}
          {/* Beside the steps, 80% of the screen's height: at the fixed height the stage was a short
              box in the middle of a tall screen, with as much empty page above and below it. */}
          <div className={cn(stageClass, 'lg:h-[70svh]')} inert aria-hidden>
            {/* Each scene grows out of the one before, in one continuous picture: the results stay
                while the profile opens over them, the message box rises from the foot of that
                profile, and the sent message is the first bubble of the conversation. */}
            <div
              ref={searchLayerRef}
              className={cn(
                'absolute inset-0',
                layerMotion,
                at('profileOpen') ? 'opacity-0' : 'opacity-100',
              )}
            >
              <SearchScene
                story={story}
                typed={keyword}
                narrowed={narrowed}
                showCards={at('searchResults')}
                cardRef={(i, el) => {
                  cardRefs.current[i] = el
                }}
              />
            </div>
            <div
              ref={profileLayerRef}
              className={cn(
                // From the first result card, where Nora's is: it opens out of that corner.
                'absolute inset-0 origin-[20%_45%]',
                layerMotion,
                showProfile
                  ? 'opacity-100'
                  : at('messageSent')
                    ? 'opacity-0'
                    : 'pointer-events-none scale-90 opacity-0',
              )}
            >
              <ProfileScene
                story={story}
                marks={marks}
                scrollRef={(el) => {
                  profileScrollRef.current = el
                }}
              />
            </div>
            <div
              ref={composerLayerRef}
              className={cn(
                'absolute inset-x-0 bottom-0',
                layerMotion,
                showComposer ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0',
              )}
            >
              <ComposerScene story={story} text={message} />
            </div>
            <div
              className={cn(
                'absolute inset-0',
                layerMotion,
                at('messageSent') ? 'opacity-100' : 'pointer-events-none opacity-0',
              )}
            >
              <ConversationScene
                story={story}
                shown={bubbles}
                typing={(at('replyTyping') && !at('reply')) || (at('linkTyping') && !at('link'))}
              />
            </div>
          </div>
          {/* Under the stage, where the closing line comes: until it does, the place holds the hint
              that the story follows the scroll. Visitors took the stage for a video and waited for
              it to go on by itself, so the hint is there from the start (Martin's request), and
              gives way to the closing line, which needs no more scrolling to be read. */}
          <div className="relative mt-4 min-h-8">
            <p
              className={cn(
                'font-heading text-fg text-title',
                layerMotion,
                at('closing') ? 'opacity-100' : 'opacity-0',
              )}
            >
              {content.closing}
            </p>
            {/* Not read out: a screen reader gets the four steps as buttons, and is not waiting
                for a picture to move. */}
            <p
              aria-hidden
              className={cn(
                'text-fg-muted pointer-events-none absolute inset-x-0 top-0 flex h-8 items-center gap-1.5 text-body',
                layerMotion,
                at('closing') ? 'opacity-0' : 'opacity-100',
              )}
            >
              <ChevronDownIcon className="size-icon-sm animate-bounce" />
              {content.scrollHint}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
