import {formatHeight, MeasurementSystem} from 'common/measurement-utils'
import {Profile} from 'common/profiles/profile'
import {Socials} from 'common/socials'
import {UserActivity} from 'common/user'
import React, {ReactNode} from 'react'
import {Col} from 'web/components/layout/col'
import {CustomLink} from 'web/components/links'
import {UserHandles} from 'web/components/user/user-handles'
import {Tooltip} from 'web/components/widgets/tooltip'
import {useChoicesContext} from 'web/hooks/use-choices'
import {useIsClient} from 'web/hooks/use-is-client'
import {useMeasurementSystem} from 'web/hooks/use-measurement-system'
import {useLocale, useT} from 'web/lib/locale'
import {
  alcoholRow,
  BIG5_KEYS,
  big5Aspects,
  big5Traits,
  cannabisRow,
  childrenRow,
  covidConsciousRow,
  DetailRow,
  DetailsContext,
  dietRow,
  DOT_SEPARATOR,
  educationRow,
  ethnicityRow,
  exerciseRow,
  genderIdentityRow,
  getConnectionGoals,
  healthTicks,
  heightRow,
  languagesRow,
  mbtiRow,
  neurotypeRow,
  orientationRow,
  politicsRow,
  psychedelicsRow,
  raisedInRow,
  religionRow,
  smokingRow,
  workRow,
} from 'web/lib/profile/profile-details'
import {cn} from 'web/lib/util/cn'
import {fromNow} from 'web/lib/util/time'

// The words of every row are built in `web/lib/profile/profile-details.ts`, shared with the profile
// export. These are re-exported for the callers that have always imported them from here.
export {DOT_SEPARATOR, getCompactSeekingText, getSeekingText} from 'web/lib/profile/profile-details'

export default function ProfileAbout(props: {
  profile: Profile
  userActivity?: UserActivity
  isCurrentUser: boolean
  /** Set when the hero already shows connection goals, so the same rows aren't repeated here. */
  omitConnectionGoals?: boolean
}) {
  const {profile, userActivity, isCurrentUser, omitConnectionGoals} = props

  return (
    // A plain block rather than a flex column: at `3xl` this list splits down the middle into the
    // rail's two columns, and only a block container fragments reliably.
    //
    // Every row is identical — same padding, same rule above it — because at that width there are
    // two of every edge and only one of them is the list's real first or last row. Anything keyed
    // to `:first-child` or `:last-child` treats the other column's edges as the middle of the list:
    // a first row without its top padding sat higher than the row starting column two, and a last
    // row without its rule closed one column and not the other.
    //
    // Which leaves the leading rule, one per column, with nothing above it. Rules go on the top of
    // each row and the whole list is painted a pixel high, so each column's first one falls outside
    // the block that clips it (`overflow-hidden`, in `RailBlocks`) — every column then reads as
    // rules between rows and nothing at either end. `top`, not a margin: this only needs to move
    // where the rules are drawn, and the columns must stay where they are.
    //
    // (The rules between rows are gone now, in every section. These are label-and-value pairs: the
    // fixed label column already lines each row up, and a dozen hairlines under one heading rule
    // was a lot of ink saying nothing. The rows sit closer together instead, see `AboutRow`.)
    <div>
      {/* Ordered by what decides whether someone reaches out, not by field category:
          1. Goals — whether the rest of this is even relevant.
          2. What they do — work, education, children.
          3. What they believe — politics, religion, diet. Diet sits with the values group rather than
             with the substances below it: on this platform vegan and vegetarian are far more often an
             ethical position than a dietary habit, and they read as one.
          4. Substances — real compatibility filters, but they narrow rather than describe.
          5. Orientation — sits above languages because it is closer to who someone is looking for than
             to the practical details below it.
          6. Languages — practical.
          7. Gender identity — only renders when the member wrote something of their own about it, so it
             is elaboration, not a demographic checkbox to scan.
          8. Background, then height, then activity metadata. Height sits down here rather than in
             the hero line: it is a number people filter on, not part of how anyone introduces
             themselves, and beside the name it was taking the weight of one. */}
      {!omitConnectionGoals && <SeekingAndRelationship profile={profile} />}
      <OccupationAndWork profile={profile} />
      <Education profile={profile} />
      <Children profile={profile} />
      <Politics profile={profile} />
      <Religion profile={profile} />
      <Diet profile={profile} />
      <Exercise profile={profile} />
      <CovidConscious profile={profile} />
      <Smoker profile={profile} />
      <Drinks profile={profile} />
      <Cannabis profile={profile} />
      <Psychedelics profile={profile} />
      <Orientation profile={profile} />
      <LanguagesSection profile={profile} />
      <GenderIdentity profile={profile} />
      <Ethnicity profile={profile} />
      <RaisedIn profile={profile} />
      <Height profile={profile} />
      {/* Your own "Active" would always say now, so the owner gets the other two facts only. */}
      <Activity
        profile={profile}
        lastOnlineTime={isCurrentUser ? undefined : userActivity?.last_online_time}
      />
    </div>
  )
}

/**
 * A small qualifier attached to a value it cannot be read without — a romantic style under a
 * connection goal, an intention under a substance answer. Deliberately quiet: it is a footnote to the
 * line above it, not a peer of it.
 *
 * The louder filled variants this used to offer are gone with the interest and cause pills. Sets of
 * tags are middot-separated text now (see `TagList`); a pill in this rail means something clickable.
 */
function Chip(props: {children: ReactNode}) {
  const {children} = props
  return (
    <span className="border-line bg-page text-fg-subtle rounded-full border px-3 py-1 text-small">
      {children}
    </span>
  )
}

/**
 * One attribute as a label/value pair on a shared baseline, separated from its neighbours by a rule
 * that spans the full width.
 *
 * The 32px bordered icon tiles this used to lead with are gone. Fifteen of them stacked in a narrow
 * rail formed a column of decoration louder than the values beside it, and none of them disambiguated
 * anything — the label already says "Education" in words.
 *
 * The label column widens on a wide rail and narrows again at `3xl`, where the rail splits into two
 * sub-columns and each one is back to roughly its original width.
 */
function AboutRow(props: {
  title: ReactNode
  text?: ReactNode
  details?: ReactNode
  children?: ReactNode
  testId?: string
}) {
  const {title, text, details, children, testId} = props
  return (
    <div
      className="3xl:grid-cols-[84px_minmax(0,1fr)] 3xl:gap-x-4 2xl:grid-cols-[120px_minmax(0,1fr)] 2xl:gap-x-6 grid break-inside-avoid grid-cols-[84px_minmax(0,1fr)] gap-x-4 py-2.5"
      data-testid={testId}
    >
      <div className="text-small text-fg-subtle">{title}</div>
      <div className="min-w-0">
        {text != null && text !== '' && <div className="text-body text-fg">{text}</div>}
        {/* Capped: free text (a diet note, say) otherwise runs as long as the column is wide, and
            a rail that has the full page width gives it far more than a readable line. `ch` is
            the width of a zero, wider than this face's average letter: 50ch is some 70 characters. */}
        {details && <div className="text-small mt-1 max-w-[50ch] text-fg-subtle">{details}</div>}
        {children}
      </div>
    </div>
  )
}

/**
 * Shared by the Details rail and the hero callout, so the two can't drift apart.
 * Returns null when the member has nothing to show for connection goals.
 */
export function useConnectionGoals(profile: Profile) {
  const t = useT()
  const {measurementSystem} = useMeasurementSystem()
  return getConnectionGoals(profile, t, measurementSystem)
}

/**
 * What every row needs besides the profile and `t`: the reader's units, their language for sorting,
 * and the option labels for profiles fetched without `*_names`.
 */
function useDetailsContext(): DetailsContext {
  const {measurementSystem} = useMeasurementSystem()
  const {locale} = useLocale()
  const choices = useChoicesContext()
  return {measurementSystem, locale, choices}
}

/** A Details row from its builder, laid out by `AboutRow`. Nothing to show renders nothing. */
function DetailRowView(props: {row: DetailRow | null; testId?: string}) {
  const {row, testId} = props
  if (!row) return null
  return (
    <AboutRow
      testId={testId}
      title={row.title}
      text={
        row.href && row.text ? (
          <CustomLink href={row.href} className={'hover:text-accent-fg'}>
            {row.text}
          </CustomLink>
        ) : (
          row.text
        )
      }
      details={row.detailItems ? <DottedList items={row.detailItems} /> : row.details}
    >
      {row.note && <div className={'text-small text-fg-subtle mt-2'}>{row.note}</div>}
    </AboutRow>
  )
}

/**
 * Connection goals for the hero — dealbreaker-class information that decides whether the rest of the
 * profile is even relevant, so it is lifted out of the Details list.
 *
 * Presented as labelled facts under a hairline rule rather than a bordered callout. A tinted box says
 * "notice this", which is the wrong instruction for the last thing in the hero: by the time the eye
 * arrives it is already reading, and a box makes it stop and re-anchor.
 */
export function ProfileConnectionGoals(props: {profile: Profile}) {
  const t = useT()
  const goals = useConnectionGoals(props.profile)

  if (!goals) return null

  const {seekingParts, relationshipText, romanticStyles} = goals

  const status = [relationshipText, ...(romanticStyles ?? [])].filter(Boolean).join(DOT_SEPARATOR)

  const factCount = [
    seekingParts.connection,
    seekingParts.genderText,
    seekingParts.ageText,
    seekingParts.distanceText,
    status,
  ].filter(Boolean).length

  return (
    // The container is what decides whether the facts fit on one row: the hero is laid out
    // differently on the profile page and in the home page story, so the viewport says little.
    <div className="@container">
      <div
        // A grid, not a wrapping row: with up to five pairs, a row that wraps put the second line's
        // labels wherever the first line's widths left them. Each column is as wide as its longest
        // value: the labels line up, and a value only wraps when the columns together do not fit.
        // All the facts share one row once the container is wide enough for that many; below it,
        // two columns (three for five facts, so the second row is not a lone fact).
        className={cn(
          'border-line mt-2 grid max-w-2xl grid-cols-[repeat(2,minmax(0,max-content))] gap-x-12 gap-y-6 border-t pt-6',
          factCount === 3 && '@md:grid-cols-[repeat(3,minmax(0,max-content))]',
          factCount === 4 && '@xl:grid-cols-[repeat(4,minmax(0,max-content))]',
          factCount === 5 &&
            '@md:grid-cols-[repeat(3,minmax(0,max-content))] @2xl:grid-cols-[repeat(5,minmax(0,max-content))]',
        )}
        data-testid="profile-connection-goals"
      >
        {/* Split back apart at render: `seekingText` is still consumed as one plain string by
          `SeekingAndRelationship`, so the builders keep returning strings. */}
        {/* One labelled fact per part rather than "Friendship · Women · 28-44" under one label: a
          middot run is the meta string the guidelines reject, and the label says what each value
          is. A part the member left open (any gender, any age, any distance) is left out, not
          shown empty. */}
        {seekingParts.connection && (
          <HeroFact label={t('profile.looking_for', 'Looking for')}>
            {seekingParts.connection}
          </HeroFact>
        )}
        {seekingParts.genderText && (
          <HeroFact label={t('profile.goals.open_to', 'Open to')}>
            {seekingParts.genderText}
          </HeroFact>
        )}
        {seekingParts.ageText && (
          <HeroFact label={t('profile.goals.ages', 'Ages')}>{seekingParts.ageText}</HeroFact>
        )}
        {seekingParts.distanceText && (
          <HeroFact label={t('profile.goals.distance', 'Distance')}>
            {seekingParts.distanceText}
          </HeroFact>
        )}
        {status && (
          <HeroFact label={t('profile.status', 'Status')}>
            <DottedList items={status.split(DOT_SEPARATOR)} />
          </HeroFact>
        )}
      </div>
    </div>
  )
}

/**
 * A run of fragments joined by middots, with the middots stepped back from the words.
 *
 * The separator is punctuation, not content, so it should not sit at the same weight as the text it
 * divides — the eyebrow over the name has always dimmed its own slashes, and these now match.
 *
 * Carries no colour or size of its own: every caller has a different register (a hero fact, a tag
 * run, a qualifier under a rail value) and the run should inherit whichever it lands in.
 */
export function DottedList(props: {items: string[]}) {
  const {items} = props
  return (
    <>
      {items.map((item, i) => (
        <React.Fragment key={i}>
          {/* The spaces around the middot are load-bearing, not decoration: they are the only
              soft-wrap opportunities in the run. Spacing the separator with padding instead leaves the
              whole list one unbreakable inline chain, which overflows any container narrower than the
              full run — the Interests block pushed the grid wide enough to scroll the page sideways. */}
          {i > 0 && (
            <>
              {' '}
              <span aria-hidden className="text-fg-subtle/50 select-none">
                ·
              </span>{' '}
            </>
          )}
          {item}
        </React.Fragment>
      ))}
    </>
  )
}

/**
 * Label over value, for the two facts that close the hero.
 *
 * Both lines stepped down from where they were. The label was `ink-400`, the one neutral grey in a
 * warm ramp, at 10px — 2.15:1 in light and 3.0:1 in dark, under AA either way for text that small.
 * The value was `ink-900`, which in dark (#F7F4EF) is within a percent of the name's white, so a
 * third-tier fact was rendering at the brightest value on the page. Only the name keeps that now.
 *
 * The label is sentence case in `fg-subtle`, like the labels in the Details rail ("Work",
 * "Education"). It was tracked capitals.
 */
function HeroFact(props: {label: string; children: ReactNode}) {
  const {label, children} = props
  return (
    <div className="min-w-0">
      <div className="text-small text-fg-subtle mb-1">{label}</div>
      <div className="text-body text-fg font-dm-sans">{children}</div>
    </div>
  )
}

function SeekingAndRelationship(props: {profile: Profile}) {
  const t = useT()
  const {profile} = props
  const goals = useConnectionGoals(profile)

  if (!goals) return null

  const {seekingText, relationshipText, romanticStyles} = goals

  // const key = relationship_status[0] as keyof typeof RELATIONSHIP_ICONS
  // const icon = RELATIONSHIP_ICONS[key] ?? FaHeart

  return (
    <AboutRow
      title={t('profile.connection_goals', 'Connection Goals')}
      text={seekingText}
      details={relationshipText}
    >
      {romanticStyles && (
        <div className="flex flex-wrap gap-2 mt-2">
          {romanticStyles!.map((r) => (
            <Chip key={r}>{r}</Chip>
          ))}
        </div>
      )}
    </AboutRow>
  )
}

// `seekingGenderLabels`, `getSeekingText` and `getCompactSeekingText` moved to
// `web/lib/profile/profile-details.ts` with the rest of the row text, so the export uses them too.

function Education(props: {profile: Profile}) {
  const t = useT()
  return <DetailRowView row={educationRow(props.profile, t)} />
}

function OccupationAndWork(props: {profile: Profile}) {
  const t = useT()
  const ctx = useDetailsContext()
  return <DetailRowView row={workRow(props.profile, t, ctx)} />
}

function Politics(props: {profile: Profile}) {
  const t = useT()
  return <DetailRowView row={politicsRow(props.profile, t)} />
}

function Religion(props: {profile: Profile}) {
  const t = useT()
  return <DetailRowView row={religionRow(props.profile, t)} />
}

function GenderIdentity(props: {profile: Profile}) {
  const t = useT()
  return <DetailRowView row={genderIdentityRow(props.profile, t)} />
}

function Orientation(props: {profile: Profile}) {
  const t = useT()
  return <DetailRowView row={orientationRow(props.profile, t)} />
}

function Neurotype(props: {profile: Profile}) {
  const t = useT()
  return <DetailRowView row={neurotypeRow(props.profile, t)} />
}

function Ethnicity(props: {profile: Profile}) {
  const t = useT()
  return <DetailRowView row={ethnicityRow(props.profile, t)} />
}

function Height(props: {profile: Profile}) {
  const t = useT()
  const ctx = useDetailsContext()
  return <DetailRowView testId="profile-height" row={heightRow(props.profile, t, ctx)} />
}

function Smoker(props: {profile: Profile}) {
  const t = useT()
  return <DetailRowView row={smokingRow(props.profile, t)} />
}

function Drinks(props: {profile: Profile}) {
  const t = useT()
  // The word the form offers, not the number behind it: see `alcoholRow`.
  return <DetailRowView row={alcoholRow(props.profile, t)} />
}

function Diet(props: {profile: Profile}) {
  const t = useT()
  return <DetailRowView row={dietRow(props.profile, t)} />
}

function Exercise(props: {profile: Profile}) {
  const t = useT()
  return <DetailRowView row={exerciseRow(props.profile, t)} />
}

function CovidConscious(props: {profile: Profile}) {
  const t = useT()
  return <DetailRowView row={covidConsciousRow(props.profile, t)} />
}

function LanguagesSection(props: {profile: Profile}) {
  const t = useT()
  return <DetailRowView row={languagesRow(props.profile, t)} />
}

function Cannabis(props: {profile: Profile}) {
  const t = useT()
  return <DetailRowView row={cannabisRow(props.profile, t)} />
}

function Psychedelics(props: {profile: Profile}) {
  const t = useT()
  return <DetailRowView row={psychedelicsRow(props.profile, t)} />
}

// function WantsKids(props: {profile: Profile}) {
//   const t = useT()
//   const {profile} = props
//   const wantsKidsStrength = profile.wants_kids_strength
//   if (wantsKidsStrength == null || wantsKidsStrength < 0) return null
//   const wantsKidsText =
//     wantsKidsStrength == 0
//       ? t('profile.wants_kids_0', 'Does not want children')
//       : wantsKidsStrength == 1
//         ? t('profile.wants_kids_1', 'Leaning against')
//         : wantsKidsStrength == 2
//           ? t('profile.wants_kids_2', 'Neutral')
//           : wantsKidsStrength == 3
//             ? t('profile.wants_kids_3', 'Leaning towards')
//             : t('profile.wants_kids_4', 'Wants children')
//
//   return (
//     <AboutRow
//       icon={<MdOutlineChildFriendly className="h-5 w-5" />}
//       text={wantsKidsText}
//       testId="profile-about-wants-kids"
//     />
//   )
// }

/**
 * A profile change this much later than the member was last here was not theirs: the column behind
 * "Updated" also moves when a moderator, a space or a site-wide rename touches the row.
 */
const UPDATED_AFTER_ACTIVE_SLACK_MS = 60 * 60 * 1000

/**
 * When the member was last here, last changed their profile, and joined: "Active 4 days ago ·
 * Updated 2 weeks ago · Joined 2 years ago". Each fact is left out when its date is missing.
 *
 * All three are relative. They were mixed at first ("Active 4 days ago", "Updated in October",
 * "Member since March 2025"), which made one row speak in two ways about the same kind of fact;
 * relative is what the first of them already was, and it is the question a reader has: how recent.
 *
 * "Updated" is `profiles.last_modification_time`, which a trigger moves on any change to the row
 * except the daily age refresh (see `update_last_modification_time`), so not only on the member's own
 * edits. It is therefore left out when it is later than the member was last active: "Active 4 days
 * ago · Updated a day ago" said something that cannot have happened. "Joined" is
 * `profiles.created_time`, written in the same transaction as the account. Both columns are sent to
 * whoever may read the profile at all (`ALWAYS_SHOWN_COLUMNS`), so this asks for nothing more.
 */
function Activity(props: {profile: Profile; lastOnlineTime?: string}) {
  const t = useT()
  const {locale} = useLocale()
  const {profile, lastOnlineTime} = props
  // Drawn after hydration only. The dates are in the statically generated page, which can be served
  // for a while after it was built: "2 days ago" from the server and "3 days ago" from the browser,
  // or a month in the server's time zone rather than the reader's, would be a hydration mismatch.
  const isClient = useIsClient()
  const updated = isClient ? profile.last_modification_time : undefined
  const joined = isClient ? profile.created_time : undefined
  const updatedAfterActive =
    !!updated &&
    !!lastOnlineTime &&
    new Date(updated).getTime() - new Date(lastOnlineTime).getTime() > UPDATED_AFTER_ACTIVE_SLACK_MS

  const facts = [
    lastOnlineTime &&
      t('profile.last_online', 'Active {time}', {
        time: fromNow(lastOnlineTime, true, t, locale),
      }),
    updated &&
      !updatedAfterActive &&
      t('profile.updated_ago', 'Updated {time}', {time: fromNow(updated, true, t, locale)}),
    joined && t('profile.joined_ago', 'Joined {time}', {time: fromNow(joined, true, t, locale)}),
  ].filter((f): f is string => !!f)

  if (!facts.length) return null
  return (
    <AboutRow
      testId="profile-about-last-online"
      title={t('profile.activity', 'Activity')}
      text={<FactRun items={facts} />}
    />
  )
}

/**
 * Middot-joined like `DottedList`, but each fact wraps as a whole. The rail is about 200px wide on a
 * desktop, so this run takes two or three lines there, and with every space a break the lines fell
 * mid-fact ("Member since September" / "2025") with a dot left hanging at the end of one.
 *
 * Each fact is an inline block that carries the dot before it, in its left padding. The run is shifted
 * left by one dot's width inside a clipping box, so the dot of whichever fact starts a line falls in
 * the clipped strip: no line starts or ends on a separator. A fact wider than the whole line still
 * wraps inside itself.
 */
function FactRun(props: {items: string[]}) {
  const {items} = props
  return (
    <span className="block overflow-hidden">
      <span className="-ml-4 block">
        {items.map((item, i) => (
          <React.Fragment key={i}>
            {/* The space between facts is what lets them wrap apart, and what a screen reader
                reads between them, since the dots are hidden from it. */}
            {i > 0 && ' '}
            {/* The dot sits in the fact's left padding rather than inline: a fact too wide for
                the line wraps inside itself, and its second line has to start at the padding, not
                in the clipped strip where the dot is. */}
            <span className="relative inline-block pl-4">
              <span
                aria-hidden
                // `w-3`, not the padding's `w-4`: the space before the fact adds about 4px on
                // the left, and a dot centred in 12px of the 16px sits midway between the facts.
                className="text-fg-subtle/50 absolute left-0 w-3 text-center select-none"
              >
                ·
              </span>
              {item}
            </span>
          </React.Fragment>
        ))}
      </span>
    </span>
  )
}

function Children(props: {profile: Profile}) {
  const t = useT()
  return <DetailRowView row={childrenRow(props.profile, t)} />
}

// function HasKids(props: {profile: Profile}) {
//   const t = useT()
//   const {profile} = props
//   if (typeof profile.has_kids !== 'number') return null
//   const hasKidsText =
//     profile.has_kids == 0
//       ? t('profile.has_kids.doesnt_have_kids', 'Does not have children')
//       : profile.has_kids > 1
//         ? t('profile.has_kids_many', 'Has {count} kids', {
//             count: profile.has_kids,
//           })
//         : t('profile.has_kids_one', 'Has {count} kid', {
//             count: profile.has_kids,
//           })
//   const faChild = <FaChild className="h-5 w-5" />
//   const icon =
//     profile.has_kids === 0 ? (
//       <div className="relative h-5 w-5">
//         {faChild}
//         <div className="absolute inset-0">
//           {/*<div className="absolute top-1/2 left-0 h-0.5 w-full -translate-y-1/2 rotate-45 transform bg-ink-500"/>*/}
//           <div className="absolute top-1/2 left-0 h-0.5 w-full -translate-y-1/2 -rotate-45 transform bg-ink-1000" />
//         </div>
//       </div>
//     ) : (
//       faChild
//     )
//   return <AboutRow icon={icon} text={hasKidsText} testId={'profile-about-has-kids'} />
// }

function RaisedIn(props: {profile: Profile}) {
  const t = useT()
  return <DetailRowView row={raisedInRow(props.profile, t)} />
}

/**
 * Interests and causes are separate rail sections rather than one block with an inner heading.
 *
 * Combined, "Causes" ended up labelled rule-then-label while its neighbour "Interests" was
 * label-then-rule — two heading systems stacked against each other. Each is now a peer of Details and
 * Links, and gets that same treatment from `RailSection`.
 */
/**
 * Labels come with the profile now (`interests_names`, aligned index-for-index with `interests`),
 * so rendering three tags no longer depends on the browser holding a map of every option in the
 * product. The map is still consulted as a fallback for profiles fetched by an older code path that
 * has not been redeployed yet; when neither has the label, the id is dropped rather than shown raw.
 */
function useSortedChoices(
  ids: string[] | null | undefined,
  names: string[] | null | undefined,
  group: 'interests' | 'causes',
) {
  const choices = useChoicesContext()
  const {locale} = useLocale()
  return (ids
    ?.map((id, i) => names?.[i] ?? choices?.[group]?.[id])
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, locale)) ?? []) as string[]
}

export function ProfileInterests(props: {profile: Profile}) {
  const interests = useSortedChoices(
    props.profile.interests,
    props.profile.interests_names,
    'interests',
  )
  if (!interests.length) return null
  return <TagList items={interests} />
}

export function ProfileCauses(props: {profile: Profile}) {
  const causes = useSortedChoices(props.profile.causes, props.profile.causes_names, 'causes')
  if (!causes.length) return null
  return <TagList items={causes} />
}

/**
 * An unordered set of taxonomy tags as one middot-separated run, matching how the Work row already
 * lists work areas — the same shape of data, so it gets the same shape of presentation.
 *
 * These were pills, which read as buttons. Nothing here is clickable, and the Links block below is,
 * so the affordance was pointing at the wrong things. Pills now mean "you can click this"; text means
 * "you can read this". Middots rather than commas because several tags carry internal punctuation
 * ("Animal welfare & rights", "Health & Medicine") that commas would blur together.
 */
function TagList(props: {items: string[]}) {
  const {items} = props
  return (
    <div className="text-body text-fg">
      <DottedList items={items} />
    </div>
  )
}

/**
 * Whether the Personality card has anything to show. Exported so the card and its call site
 * (`profile/profile-info.tsx`) can't drift apart and render an empty card.
 */
export function hasPersonality(profile: Profile) {
  const p = profile as any
  return !!(profile.mbti || p.neurotype?.length || p.neurotype_details || hasBigFive(profile))
}

/** Big Five is its own rail section, so it needs its own emptiness check. */
export function hasBigFive(profile: Profile) {
  // The traits alone: an aspect is shown only under a trait that has a score (`big5Aspects`).
  return BIG5_KEYS.some((key) => profile[key] != null)
}

// `BIG5_KEYS` lives in `web/lib/profile/profile-details.ts`.

/** Whether the Accessibility card has anything to show. Shared with its call site, as with `hasPersonality`. */
export function hasAccessibility(profile: Profile) {
  return !!profile.accessibility_notes || !!profile.has_disability || !!profile.has_chronic_illness
}

/**
 * Its own card, first below Details, rather than a row in Details: it is practical meet-up
 * information, not a demographic attribute, and it reads as an aside when buried in a list of them.
 *
 * Rendered as the member wrote it — no choice mapping, no chips, line breaks preserved. The whole point of
 * this field being free text is that the framing belongs to them, so the UI must not restructure it.
 */
export function ProfileAccessibility(props: {profile: Profile}) {
  const {profile} = props
  const t = useT()
  const notes = (profile as any).accessibility_notes as string | null | undefined
  // "Disabled", "Chronically ill": the member's own word for themselves, above their notes
  // (docs/covid-conscious-space.md §3). In the ink colour, as a value of the Details rail; the notes
  // under them are in the same colour.
  const ticks = healthTicks(profile, t)

  if (!notes && !ticks.length) return null

  return (
    <Col className="gap-2">
      {ticks.length > 0 && (
        <div className="text-body text-fg" data-testid="profile-health-ticks">
          <DottedList items={ticks} />
        </div>
      )}
      {notes && <div className="text-body whitespace-pre-wrap text-fg">{notes}</div>}
    </Col>
  )
}

/** Whether the Online communities card has anything to show. Same shape as `hasAccessibility`. */
export function hasOnlineCommunities(profile: Profile) {
  return !!(profile as any).online_communities
}

/**
 * Sits right after Links in the rail: handles say where the member broadcasts, this says where they
 * gather. Rendered as written, line breaks preserved — the whole point of free text is that the list is
 * theirs, so the UI must not restructure it into chips.
 */
export function ProfileOnlineCommunities(props: {profile: Profile}) {
  const {profile} = props
  const communities = (profile as any).online_communities as string | null | undefined
  const t = useT()

  if (!communities) return null

  // Captioned because it is free text under a "Links" heading: without it, "vegan dating lounge
  // https://discord.gg/…" reads as a stray link rather than an answer to "where do you hang out online?".
  return (
    <div>
      <div className="text-fg-subtle microcaps" style={{marginBottom: '7px'}}>
        {t('profile.online_communities_label', 'Hangs out online')}
      </div>
      <div className="text-body whitespace-pre-wrap text-fg-muted">{communities}</div>
    </div>
  )
}

export function ProfilePersonality(props: {profile: Profile}) {
  const {profile} = props

  if (!hasPersonality(profile)) return null

  return (
    // The same list as Details: label and value, rows the same distance apart. `-mt-2.5` takes back
    // the row's own top padding, since `RailSection` already adds room under the heading, so MBTI
    // sits where "Work" does in Details.
    <Col
      className={cn(
        // Not `overflow-hidden`: the box has no border or fill to round off, and clipping cut the
        // Big Five tooltips in half whenever Big Five was the first row (no MBTI or neurotype above).
        'relative',
        // No rule between rows, as in Details.
        '-mt-2.5',
      )}
    >
      {/* Grouped with MBTI rather than with orientation in the Details card: it describes how
          someone's mind works, and matters just as much for friendship and collaboration as for dating. */}
      <Neurotype profile={profile} />
      <MBTI profile={profile} />
      <Big5Traits profile={profile} />
      <Big5Aspects profile={profile} />
    </Col>
  )
}

/** Big Five as a rail section of its own — see `ProfileInterests` for why the inner labels went away. */
export function ProfileBigFive(props: {profile: Profile}) {
  return (
    <>
      <Big5Traits profile={props.profile} />
      <Big5Aspects profile={props.profile} />
    </>
  )
}

function MBTI(props: {profile: Profile}) {
  const {profile} = props
  const t = useT()

  const row = mbtiRow(profile, t)
  if (!row) return null

  // const mbtiTypeName = mbtiType ? t(`profile.mbti.${mbtiType}`, MBTI_TYPE_NAMES[mbtiType]) : null

  return (
    <AboutRow
      title={row.title}
      text={row.text}
      // details={mbtiTypeName ?? undefined}
    />
  )
}

function Big5Traits(props: {profile: Profile}) {
  const t = useT()
  const {profile} = props

  const traits = big5Traits(profile, t)

  const hasAnyTraits = traits.some((trait) => trait.value !== null && trait.value !== undefined)

  if (!hasAnyTraits) {
    return <></>
  }

  // One row of the Personality section, the same shape as MBTI above it: the title on the left and
  // the five scores side by side as the value. It was a rail section of its own, five full-width
  // rows tall, which gave five numbers more room than the bio's neighbours get.
  //
  // Each trait shows its initial, in the order that spells OCEAN, with the full name in a tooltip
  // and in the text for screen readers. The bar is a thin upright one at partial accent strength, and
  // still one fill for every value: colouring the ends of the range differently from the middle
  // passed a judgement on the trait.
  return (
    <AboutRow
      title={t('profile.big5', 'Big Five')}
      testId="profile-about-big-five-personality-traits"
    >
      <div className="grid max-w-xs grid-cols-5 gap-3">
        {traits.map((trait) => {
          if (trait.value === null || trait.value === undefined) return <div key={trait.key} />

          return (
            <Tooltip key={trait.key} text={`${trait.label}: ${trait.value}`} placement="top">
              <div className="flex cursor-default items-stretch gap-2">
                {/* Upright, filling from the bottom: five of them side by side read as a small
                    chart, where five horizontal ones read as five underlines. */}
                <div className="bg-surface-sunken flex h-9 w-1 flex-col justify-end overflow-hidden rounded-full">
                  <div
                    className="w-full rounded-full"
                    style={{
                      height: `${trait.value}%`,
                      backgroundColor: 'color-mix(in srgb, var(--color-accent) 55%, transparent)',
                    }}
                  />
                </div>
                <div className="flex flex-col justify-between leading-none">
                  <span className="text-body text-fg tabular-nums leading-none">{trait.value}</span>
                  <span className="text-caption text-fg-subtle leading-none" aria-hidden>
                    {trait.label.charAt(0)}
                  </span>
                  <span className="sr-only">{trait.label}</span>
                </div>
              </div>
            </Tooltip>
          )
        })}
      </div>
    </AboutRow>
  )
}

/**
 * The two aspects of each trait, as the row under the Big Five: each name in full with its score, in
 * the order of the bars above, wrapping like a sentence so the row fits the narrow rail as well as
 * the wide one. Names rather than initials and bars: ten of them have no word like OCEAN to be read
 * by, and ten more bars would turn a detail of the row above into the largest thing in the section.
 */
function Big5Aspects(props: {profile: Profile}) {
  const t = useT()
  const aspects = big5Aspects(props.profile, t)

  if (!aspects.length) return null

  return (
    <AboutRow
      title={t('profile.big5_aspects', 'Big Five aspects')}
      testId="profile-about-big-five-aspects"
    >
      <dl className="flex max-w-[50ch] flex-wrap gap-x-4 gap-y-1">
        {aspects.map((aspect) => (
          <div key={aspect.key} className="flex items-baseline gap-1.5">
            <dt className="text-small text-fg-muted">{aspect.label}</dt>
            <dd className="text-body text-fg tabular-nums">{aspect.value}</dd>
          </div>
        ))}
      </dl>
    </AboutRow>
  )
}

export function ProfileLinks(props: {profile: Profile}) {
  const {profile} = props
  const links = (profile.links ?? {}) as Socials

  if (!links || Object.keys(links).length === 0) return null

  return (
    <Col className={cn('relative gap-3 overflow-hidden rounded-detail')}>
      <UserHandles links={links} />
    </Col>
  )
}

export const formatProfileValue = (
  key: string,
  value: any,
  measurementSystem: MeasurementSystem = 'imperial',
  t: ReturnType<typeof useT>,
) => {
  if (Array.isArray(value)) {
    return value.join(', ')
  }
  switch (key) {
    case 'created_time':
    case 'last_online_time':
      return fromNow(new Date(value).valueOf())
    case 'is_smoker':
    case 'diet':
    case 'has_pets':
      return value ? t('common.yes', 'Yes') : t('common.no', 'No')
    case 'height_in_inches':
      return formatHeight(value, measurementSystem)
    case 'pref_age_max':
    case 'pref_age_min':
      return null // handle this in a special case
    case 'wants_kids_strength':
      return renderAgreementScale(value, t)
    default:
      return value
  }
}

const renderAgreementScale = (value: number, t: ReturnType<typeof useT>) => {
  if (value == 1) return t('profile.agreement.strongly_disagree', 'Strongly disagree')
  if (value == 2) return t('profile.agreement.disagree', 'Disagree')
  if (value == 3) return t('profile.agreement.neutral', 'Neutral')
  if (value == 4) return t('profile.agreement.agree', 'Agree')
  if (value == 5) return t('profile.agreement.strongly_agree', 'Strongly agree')
  return ''
}

// `formatChoiceList`, `formatPartnerPreferences` and `capitalizeAndRemoveUnderscores` moved to
// `web/lib/profile/profile-details.ts`.

// export const RELATIONSHIP_ICONS = {
//   single: FiUser,
//   married: GiRing,
//   casual: FaHeart,
//   long_term: FaHeart,
//   open: FaUsers,
// } as const
