import {EyeSlashIcon, FunnelIcon, LockClosedIcon} from '@heroicons/react/24/outline'
import {MIN_BIO_LENGTH} from 'common/constants'
import {isAdminUserId} from 'common/envs/constants'
import {Profile} from 'common/profiles/profile'
import {
  effectiveAudience,
  isNarrowerThan,
  parseFieldVisibility,
  profileAudience,
} from 'common/profiles/visibility'
import {User, UserActivity} from 'common/user'
import Link from 'next/link'
import React, {useRef, useState} from 'react'
import toast from 'react-hot-toast'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {OwnVisibilityNotice, ProfileAccessBar} from 'web/components/profile/profile-access'
import ProfileHeroPhoto, {
  ProfileHeroPhotos,
  useHeroFit,
} from 'web/components/profile/profile-hero-photo'
import {ProfilePhotos} from 'web/components/profile/profile-photos'
import {ProfileConnectionGoals} from 'web/components/profile-about'
import {SpaceLabels, VerifiedBadge} from 'web/components/spaces/space-labels'
import {DonorBadge} from 'web/components/widgets/donor-badge'
import {linkClass} from 'web/components/widgets/site-link'
import {AdminBadge} from 'web/components/widgets/user-link'
import {useAdminOrMod} from 'web/hooks/use-admin'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {useElementSize} from 'web/hooks/use-element-size'
import {useMinWidth} from 'web/hooks/use-min-width'
import {usePauseProfile} from 'web/hooks/use-pause-profile'
import {useProfile} from 'web/hooks/use-profile'
import {useSafeLayoutEffect} from 'web/hooks/use-safe-layout-effect'
import {useUser} from 'web/hooks/use-user'
import {updateProfile} from 'web/lib/api'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'
import {capitalizePure} from 'web/lib/util/time'

import ProfilePrimaryInfo from './profile-primary-info'

/**
 * The first screen of a profile: photos, identity, connection goals, tagline.
 *
 * These are the things a visitor decides on before reading anything else, so they share one band at the
 * top instead of being spread across the page. Everything ranked below them lives in `ProfileContent`.
 *
 * No call to action here on purpose: reaching out belongs to the top bar (always reachable) and the
 * Connect section at the end, not to the moment someone is still deciding who they are looking at.
 *
 * The photos share the band at the height of the text beside it, as many as fit whole in upload
 * order; the rest go in rows under the bio, where they get room to be seen.
 */
export default function ProfileHero(props: {
  user: User
  profile: Profile
  userActivity?: UserActivity
  simpleView?: boolean
  isHiddenFromMe: boolean | undefined
  /**
   * A members-only profile being read by someone who is not signed in. The server has already
   * stripped the row down to its display name, so almost everything below would render empty
   * anyway — but the band is drawn deliberately rather than accidentally, so that a stale cached
   * profile can never put back what the redaction took out.
   */
  locked?: boolean
  /** Re-reads the profile after the owner resumes it from the paused notice. */
  refreshProfile?: () => void
  /**
   * In the panel beside a conversation (see ProfileInfo's prop of the same name): the name and the
   * tagline a step down the type scale, so the panel does not outweigh the chat, and one photo
   * instead of a strip the panel is too narrow to show (the rest go under the bio).
   */
  embedded?: boolean
  /** The profile's photos, shared with the rows under the bio (see `useProfilePhotos`). */
  photos: ProfilePhotos
  /** See ProfileInfo's prop of the same name. */
  partial?: boolean
}) {
  const {
    user,
    profile,
    isHiddenFromMe,
    simpleView,
    locked,
    refreshProfile,
    embedded,
    photos,
    partial,
  } = props
  const currentUser = useUser()
  const isCurrentUser = currentUser?.id === user.id
  const isMod = useAdminOrMod()
  const t = useT()

  // No id: a draft with no account behind it (see ProfileInfo's `draft`).
  const {data: donorBadge} = useAPIGetter(
    'get-donor-badge',
    locked || partial || !user.id ? undefined : {userId: user.id},
  )
  const donorAmountCents = donorBadge?.amountCents ?? profile.donor_past_year_cents ?? 0

  // Mirrors the `shortBio` filter in the backend's `get-profiles`: keep the two in sync.
  // A bio or headline its owner keeps from members does not count: search goes by what a member
  // would be shown on the card, not by what was written (docs/profile-visibility.md).
  const shownToMembers = (field: 'bio' | 'headline') =>
    !isNarrowerThan(effectiveAudience(profile, field), 'member')
  const hasBio = (profile.bio_length ?? 0) >= MIN_BIO_LENGTH
  const hasHeadline = profile.headline != null
  // The same test on the member's own copy of their profile (`useProfile`), which is always read
  // signed in and whole. The `profile` this page is drawn from is, for a moment after it loads, the
  // public copy: built for a signed-out reader, with the headline and the bio taken out wherever
  // they are for members only. A member with a headline and a short bio opened their own page and
  // was told, in red, that they had no headline and a bio too short, until the full read arrived
  // half a second later (reported by a member). The notice now needs both copies to agree, so it
  // waits for the member's own one and never speaks from the cut-down one.
  const ownProfile = useProfile()
  const ownIsFilteredFromSearch =
    !!ownProfile &&
    !(
      ((ownProfile.bio_length ?? 0) >= MIN_BIO_LENGTH &&
        !isNarrowerThan(effectiveAudience(ownProfile, 'bio'), 'member')) ||
      (ownProfile.headline != null &&
        !isNarrowerThan(effectiveAudience(ownProfile, 'headline'), 'member'))
    )
  const isFilteredFromSearch =
    !((hasBio && shownToMembers('bio')) || (hasHeadline && shownToMembers('headline'))) &&
    (!isCurrentUser || ownIsFilteredFromSearch)
  // Written, but hidden: the fix is a visibility choice, not more writing, so the notice says so.
  const filteredByVisibility = isFilteredFromSearch && (hasBio || hasHeadline)

  // The photo is matched to the height of the text, so both are measured rather than guessed.
  const bandRef = useRef<HTMLDivElement>(null)
  const textRef = useRef<HTMLDivElement>(null)
  const bandSize = useElementSize(bandRef)
  const textSize = useElementSize(textRef)
  // Side by side, the text column beside the photo gets narrow well before the band does (the
  // profile panel beside a chat, a small laptop with the sidebar open): the tagline ends up a word
  // per line. Below this band width only the name and the line above it stay beside the photo, and
  // the rest runs full width underneath. Phones keep the stacked layout (photo above text).
  // Measured on the band, not the window, so the panel gets it at any window size.
  const isSideBySide = useMinWidth(768)
  // Photo above all the text, as on a phone, whenever the band is too narrow for the photo, the gap
  // and a readable name column side by side — on a narrow window, or in the profile panel beside a
  // chat at any window size. Undefined until the band is measured: the `md:` classes then decide,
  // so the server-rendered first paint is unchanged.
  const stacked = !bandSize
    ? undefined
    : !isSideBySide || bandSize.width < HERO_STACK_BELOW_REM * rootFontPx()
  const splitHero =
    stacked === false && !!bandSize && bandSize.width < HERO_SPLIT_BELOW_REM * rootFontPx()

  // Right of the text side by side, above it when stacked.
  const photoOrderClass =
    stacked === undefined ? 'md:order-last' : stacked ? undefined : 'order-last'

  // As many photos as fit whole beside the text (or across the band, stacked); the rest go under the
  // bio. Not in the panel beside a chat: there the hero keeps to one photo, and the rest go under the
  // bio.
  const heroFit = useHeroFit({
    // Every photo the hero could take, in upload order: what it shows is a prefix of these.
    photos: photos.allPhotos,
    ready: photos.shapesReady,
    textHeight: textSize?.height,
    textWidth: textSize?.width,
    bandWidth: bandSize?.width,
    stacked,
    split: splitHero,
    textGap: (splitHero ? HERO_SPLIT_GAP_REM : HERO_GAP_REM) * rootFontPx(),
  })
  const {setHeroCount} = photos
  useSafeLayoutEffect(() => {
    if (!embedded && !locked) setHeroCount(Math.max(1, heroFit.count))
  }, [embedded, locked, heroFit.count, setHeroCount])

  // In the panel: one line at the screen-title size, cut short rather than wrapped.
  const name = (
    <span
      className={cn(
        'font-heading text-fg font-normal tracking-tight',
        embedded ? 'block min-w-0 max-w-full truncate text-headline' : 'text-display',
      )}
    >
      {user.name}
    </span>
  )

  // Just the name, at the same display size it has on any other profile: this is a person's page,
  // not an error state, and the panel underneath does the explaining.
  if (locked) {
    return (
      <Col className="gap-5">
        <div
          data-testid="profile-display-name-age"
          className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2"
        >
          {name}
          {isAdminUserId(user.id) && <AdminBadge className="px-2 py-1 text-caption" />}
        </div>
      </Col>
    )
  }

  // Headline, keywords and goals: beside the photo on a wide band, below the name-and-photo row on
  // a narrower one (see splitHero).
  const heroDetails = (
    <>
      {/* The tagline is the one thing on this page written to be read as a voice, so it gets the
              serif italic at display size instead of a quoted aside pinned behind a rule.
              The colour has to be per-theme, because the primary ramp inverts and no single step is an
              accent on both grounds. Dark gets `primary-700` (#DCAB71), warm gold that steps down from
              the name's white — as `primary-900` it was #F3E4CE, within a few percent of the name, so
              the amber did no work. Light gets no accent at all: any amber dark enough to clear AA on
              the beige canvas is a mid-brown (700 is #855022), which reads as muddy rather than warm.
              There the italic serif is already doing the differentiating, and `ink-700` just steps it
              back from the black of the name.
              The negative indent hangs the opening quote into the margin so the first word lines up
              with the name's first letter; without it the glyph pushes the text right by ~0.35em and
              the tagline looks accidentally indented. */}
      {profile.headline && (
        <div
          className={cn(
            'font-heading text-fg max-w-[38ch] font-normal italic leading-normal sm:max-w-[52ch]',
            embedded ? 'text-lead' : 'text-title',
          )}
          data-testid="profile-headline"
          // Hangs the opening quote mark outside the text block. Local to this one line of type.
          style={{textIndent: '-0.38em'}}
        >
          “{profile.headline}”
        </div>
      )}

      {/* The spaces this member is in, as the reader may see them (docs/spaces.md §3, §5.2). The
          Verified badge is not here but beside the name (2026-11-30): it says something about the
          person, and only the Impact space verifies, so there is never more than one. */}
      <SpaceLabels spaces={profile.spaces} linked hideVerified />

      {/* Unboxed: the rail already established that an outline means "you can click this" (see the
              `Chip` docstring in profile-about), and nothing here is clickable. The border was also
              carrying almost no weight — `canvas-300` sits at 1.30:1 on the light canvas and 1.75:1 on
              the dark one, so the boxes read as ghosts rather than as objects, and no single value
              fixes both: the ink ramp inverts, so any border strong enough to register in light is a
              cage in dark.
              Separation comes from the gap instead, opened to 24px because without a box the only
              thing dividing two tags is space, and 8px against the 0.16em tracking inside them read as
              one continuous run.
              Colour is off the brand ramp on purpose: as `primary-800` these were near-cream in dark
              mode, so the thing meant to be read last was as bright as the tagline, and amber stopped
              meaning anything by being used twice. */}
      {/* Sentence case at `text-small`, no tracking: these are the member's own words, not labels,
              and uppercase runs long in German and French (docs/ui-guidelines.md §2). */}
      {profile.keywords && profile.keywords.length > 0 && (
        <Row className="max-w-3xl flex-wrap gap-x-6 gap-y-2.5" data-testid="profile-keywords">
          {profile.keywords.map(capitalizePure).map((tag, i) => (
            <span key={i} className="text-fg-muted text-small">
              {tag.trim()}
            </span>
          ))}
        </Row>
      )}

      <ProfileConnectionGoals profile={profile} />
    </>
  )

  return (
    <Col className="gap-5">
      {currentUser && !isCurrentUser && isHiddenFromMe && (
        <Notice icon={<EyeSlashIcon className="size-icon-sm flex-none" />}>
          {t(
            'profile_grid.hidden_notice',
            "You hid this person, so they don't appear in your search results.",
          )}
        </Notice>
      )}
      {/* Who sees this profile, on your own page; and on someone else's, where approvals stand
          between the two of you (docs/profile-visibility.md). */}
      {/* Not while the profile is paused: "visible to everyone" directly above "no one else can
          access it" is a contradiction, and the paused notice is the one that is true. */}
      {currentUser && isCurrentUser && !locked && !profile.disabled && (
        <OwnVisibilityNotice profile={profile} />
      )}
      {currentUser && !isCurrentUser && !locked && !partial && !simpleView && (
        <ProfileAccessBar user={user} profile={profile} />
      )}
      {currentUser && isCurrentUser && profile.disabled && (
        <Notice icon={<LockClosedIcon className="size-icon-sm flex-none" />} tone="danger">
          <span>
            {t(
              'profile.header.disabled_notice',
              'You paused your profile, so no one else can access it.',
            )}
          </span>
          {/* The way back, right where the state is announced: pausing itself lives in Settings. */}
          <ResumeProfileButton onResumed={refreshProfile} />
        </Notice>
      )}
      {currentUser && isCurrentUser && !profile.disabled && isFilteredFromSearch && (
        <Notice icon={<FunnelIcon className="size-icon-sm flex-none" />} tone="danger">
          {filteredByVisibility ? (
            <>
              <span>
                {t(
                  'profile.bio.hidden_from_members_notice',
                  'What you wrote in your headline and bio is hidden from members, so your profile is left out of search results by default. Show at least one of the two to members to appear there.',
                )}
              </span>
              {/* The one-click fix, for whichever of the two is there to show: the headline when
                  there is one (it is the shorter, more deliberate text), the bio otherwise. */}
              <ShowToMembersButton
                profile={profile}
                field={hasHeadline ? 'headline' : 'bio'}
                onDone={refreshProfile}
              />
            </>
          ) : (
            <>
              <span>
                {t(
                  'profile.bio.too_short_tooltip',
                  "Since you have no headline and your bio is too short, Compass' algorithm filters out your profile from search results by default. This ensures searches show meaningful profiles.",
                )}
              </span>
              {/* The quickest way back into search: one or two sentences, against a 500-character bio. */}
              <Link href="/profile#profile-headline" className="font-medium underline">
                {t('profile.bio.add_headline', 'Add a headline')}
              </Link>
            </>
          )}
        </Notice>
      )}
      {/* Everyone else is turned away at the page level, so a mod reading this is the only visitor
          there is — say so, or the page looks like an ordinary profile. */}
      {!isCurrentUser && isMod && profile.disabled && (
        <Notice icon={<LockClosedIcon className="size-icon-sm flex-none" />} tone="danger">
          {t(
            'profile.header.disabled_notice_mod',
            '{name} paused their profile. Only moderators can see this page.',
            {name: user.name},
          )}
        </Notice>
      )}

      {/* The text is capped rather than left to fill the row, and the photo follows it directly:
          pinned to the far margin it read as a second column with a gutter of dead space between
          the two, and the tagline stretched to a measure nobody wants to read. Whatever is left
          over on a wide screen sits to the right of the photo. */}
      {/* `items-start`, never `stretch`: the photo takes its size from the text column, so stretching
          that column to the row height would feed the photo its own height back. A short profile
          then kept whatever size the photo happened to start at instead of shrinking to the text. */}
      <div
        ref={bandRef}
        className={cn(
          // One gap class per branch: two unprefixed gaps tie, and stylesheet order, not this list,
          // decides which wins.
          'flex',
          stacked === undefined
            ? 'flex-col gap-10 md:flex-row md:items-start md:gap-18'
            : stacked
              ? 'flex-col gap-10'
              : cn('flex-row items-start', splitHero ? 'gap-8' : 'gap-18'),
        )}
      >
        {embedded ? (
          photos.visibleUrls.length > 0 && (
            <ProfileHeroPhoto
              // Right of the text on desktop, above it when stacked: a photo is what you look at
              // first either way, and on a wide screen the name should still open the line.
              className={photoOrderClass}
              stacked={stacked}
              url={photos.visibleUrls[0]}
              textHeight={textSize?.height}
              bandWidth={bandSize?.width}
              onClick={photos.isLocked ? undefined : () => photos.openUrl(photos.visibleUrls[0])}
              verified={photos.allPhotos[0]?.verified}
              // No count: the rest of the set is in the rows under the bio, as on the full page.
            />
          )
        ) : (
          <ProfileHeroPhotos
            // Right of the text on desktop, above it when stacked: a photo is what you look at
            // first either way, and on a wide screen the name should still open the line.
            className={photoOrderClass}
            stacked={stacked}
            photos={photos.heroPhotos}
            height={heroFit.height}
            onSelect={photos.isLocked ? undefined : photos.openUrl}
          />
        )}

        {/* The text takes the width it can use up to its cap (`flex-1`, `max-w-3xl`) and the photos
            what is left, so the text's width never depends on how many photos fit beside it. */}
        <Col
          ref={textRef}
          className={cn(
            'min-w-0 gap-7',
            stacked === undefined ? 'md:max-w-3xl' : !stacked && 'max-w-3xl',
            // Split, this column is only the name, so it keeps its own width and the photos follow
            // straight after it instead of the row's spare width opening a gap between them.
            splitHero ? 'flex-initial' : 'flex-1',
          )}
        >
          {/* Place, age, height, gender read as an eyebrow above the name rather than a line under
              it: they are how you file someone, not what you call them, and above the display type
              they are read once and passed over instead of competing with the tagline. */}
          {/* The eyebrow needs air under it: at display size the name's own line box provides
              almost none, and 8px read as the two lines being one block. */}
          {/* Now under the name, in sentence case: the name is what you read first and this line
              qualifies it. Above it, in tracked capitals, it was the fourth uppercase row in the
              hero and read as a label. */}
          <Col className="gap-3">
            {/* The badge is a sibling of the link, not part of it: on the card view the whole name
                is a link to the profile, and a badge that navigates when you reach for its tooltip
                is a badge people learn not to touch. Sized up from its default 10px, which next to
                display type reads as a stray pixel rather than a mark of office. */}
            <div
              data-testid="profile-display-name-age"
              className="flex flex-wrap items-center gap-x-4 gap-y-2"
            >
              {simpleView ? (
                <Link className={linkClass} href={`/${user.username}`}>
                  {name}
                </Link>
              ) : (
                name
              )}
              {profile.spaces?.some((space) => space.verified) && <VerifiedBadge />}
              {isAdminUserId(user.id) && <AdminBadge className="px-2 py-1 text-caption" />}
              {donorAmountCents > 0 && (
                <DonorBadge amountCents={donorAmountCents} className="px-2 py-1 text-caption" />
              )}
            </div>
            <ProfilePrimaryInfo profile={profile} />
          </Col>

          {!splitHero && heroDetails}
        </Col>
      </div>

      {splitHero && <Col className="gap-7">{heroDetails}</Col>}
    </Col>
  )
}

/** Band width below which the photo goes above the text: 200px photo + 32px gap + ~280px name. */
const HERO_STACK_BELOW_REM = 32

/**
 * Band width below which the hero splits (see `splitHero`). Above it the photo stays large on the
 * right of all the text: at its cap of 46% of the band, with the 72px gap, this still leaves the
 * text column ~320px, about the narrowest the tagline reads well at. (It was 904px; that dropped
 * to the small split photo on ordinary laptop widths where the full layout fit fine.)
 */
const HERO_SPLIT_BELOW_REM = 45

/** The gap between the text and the photos (`gap-18`), and the narrower one when split (`gap-8`). */
const HERO_GAP_REM = 4.5
const HERO_SPLIT_GAP_REM = 2

const rootFontPx = () =>
  typeof window === 'undefined'
    ? 16
    : parseFloat(getComputedStyle(document.documentElement).fontSize) || 16

/**
 * Sets one field's audience to members, from the notice that says the profile is out of search
 * because that field is hidden from them. Writes the whole map back with that one entry changed —
 * removed when the profile-wide setting is already members, since only differences are stored.
 */
function ShowToMembersButton(props: {
  profile: Profile
  field: 'headline' | 'bio'
  onDone?: () => void
}) {
  const {profile, field, onDone} = props
  const t = useT()
  const [busy, setBusy] = useState(false)
  return (
    <button
      type="button"
      disabled={busy}
      className="font-medium underline disabled:opacity-60"
      onClick={async () => {
        setBusy(true)
        try {
          const next = {...parseFieldVisibility(profile.field_visibility)}
          if (profileAudience(profile) === 'member') delete next[field]
          else next[field] = 'member'
          await updateProfile({field_visibility: next})
          toast.success(t('profile.bio.show_to_members_done', 'Members can see it now'))
          onDone?.()
        } catch {
          toast.error(t('profile.access.failed', 'That did not go through. Try again.'))
        } finally {
          setBusy(false)
        }
      }}
    >
      {field === 'headline'
        ? t('profile.bio.show_headline_to_members', 'Allow members to view my headline')
        : t('profile.bio.show_bio_to_members', 'Allow members to view my bio')}
    </button>
  )
}

function ResumeProfileButton(props: {onResumed?: () => void}) {
  const t = useT()
  const {setPaused, busy} = usePauseProfile()
  return (
    <button
      type="button"
      disabled={busy}
      className="font-medium underline disabled:opacity-60"
      onClick={async () => {
        try {
          await setPaused(false)
          toast.success(t('profile.header.toast.enabled', 'Profile resumed'))
          props.onResumed?.()
        } catch {
          toast.error(t('profile.header.toast.failed_enable', 'Failed to resume profile'))
        }
      }}
    >
      {t('profile.header.menu.enable_profile', 'Resume profile')}
    </button>
  )
}

function Notice(props: {
  icon: React.ReactNode
  tone?: 'default' | 'danger'
  children: React.ReactNode
}) {
  const {icon, tone = 'default', children} = props
  return (
    // Capped at a readable measure: on a wide profile these ran the full width of the page as one
    // long line. The icon holds the first line while the text, and any action after it, wrap in
    // their own column beside it rather than back under the icon.
    <div
      className={cn(
        'flex w-fit max-w-2xl items-start gap-2 rounded-field px-4 py-3 text-small leading-snug',
        tone === 'danger' ? 'bg-danger-soft text-danger-fg' : 'bg-surface-sunken text-accent-fg',
      )}
    >
      <span className="mt-0.5 flex-none">{icon}</span>
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">{children}</div>
    </div>
  )
}
