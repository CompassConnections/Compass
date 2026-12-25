import {ArrowsPointingOutIcon, LockClosedIcon} from '@heroicons/react/24/outline'
import {JSONContent} from '@tiptap/core'
import {debug} from 'common/logger'
import {Profile} from 'common/profiles/profile'
import {isIdentityOnlyProfile} from 'common/profiles/visibility'
import {UserActivity} from 'common/user'
import {isRichTextEmpty} from 'common/util/parse'
import Link from 'next/link'
import React, {ReactNode, useEffect, useRef, useState} from 'react'
import {ProfileAnswers} from 'web/components/answers/profile-answers'
import {ProfileBio} from 'web/components/bio/profile-bio'
import {buttonClass} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {SignUpButton} from 'web/components/nav/sidebar'
import {CompatibilityOverview} from 'web/components/profile/compatibility-overview'
import {ConnectActions} from 'web/components/profile/connect-actions'
import {ProfileHeaderActions} from 'web/components/profile/profile-header'
import ProfileHero from 'web/components/profile/profile-hero'
import {ProfilePhotoRows} from 'web/components/profile/profile-photo-rows'
import {ProfilePhotos, useProfilePhotos} from 'web/components/profile/profile-photos'
import {OwnReplyStats} from 'web/components/profile/reply-stats'
import {Section, SectionHeading} from 'web/components/profile/section'
import {ProfileSpaceSections} from 'web/components/profile/space-sections'
import ProfileAbout, {
  hasAccessibility,
  hasOnlineCommunities,
  hasPersonality,
  ProfileAccessibility,
  ProfileCauses,
  ProfileInterests,
  ProfileLinks,
  ProfileOnlineCommunities,
  ProfilePersonality,
} from 'web/components/profile-about'
import {ProfileCommentSection} from 'web/components/profile-comment-section'
import {linkClass} from 'web/components/widgets/site-link'
import {shortenName} from 'web/components/widgets/user-link'
import {useElementSize} from 'web/hooks/use-element-size'
import {useGetter} from 'web/hooks/use-getter'
import {useHiddenProfiles} from 'web/hooks/use-hidden-profiles'
import {useProseCarriesRail} from 'web/hooks/use-prose-carries-rail'
import {useCompatibilityQuestionGroups} from 'web/hooks/use-questions'
import {useScrolledPast} from 'web/hooks/use-scrolled-past'
import {useStickyRail} from 'web/hooks/use-sticky-rail'
import {useUser, useViewAs} from 'web/hooks/use-user'
import {useUserActivity} from 'web/hooks/use-user-activity'
import {User} from 'web/lib/firebase/users'
import {useT} from 'web/lib/locale'
import {getStars} from 'web/lib/supabase/stars'
import {cn} from 'web/lib/util/cn'
import {promptSignIn} from 'web/lib/util/signup'

import {BackButton} from '../back-button'

const signupMessage = 'Sign up to connect with them for free'

export function ProfileInfo(props: {
  profile: Profile
  user: User
  refreshProfile: () => void
  fromProfilePage?: Profile
  fromSignup?: boolean
  // Shown beside an open conversation (the wide-screen panel on /messages/[channelId]) rather than
  // as its own page: no Back button, which would leave the chat, and no "Message" button, since
  // that is where you already are.
  embedded?: boolean
  /** "View as" controls, rendered between the top bar and the profile. Preview only. */
  previewBar?: ReactNode
  /**
   * A draft with no account behind it (`DraftProfile`, docs/prebuilt-profiles.md). The layout is this one, so
   * that it cannot drift from a real profile; what is left out is what needs an account: the top bar
   * and its actions, and the sign-up button. The empty `user.id` is what stops the requests.
   */
  draft?: boolean
  /**
   * Only what the member's card holds is known yet (`lib/profile-opening.ts`): the top of the page is
   * drawn from it, with the outline of the rest under it.
   */
  partial?: boolean
  /** False when the page takes the place of one already showing the same top: it is not faded in. */
  appear?: boolean
}) {
  const {
    profile,
    refreshProfile,
    fromProfilePage,
    fromSignup,
    embedded,
    previewBar,
    draft,
    partial,
    appear = true,
  } = props
  const t = useT()

  const currentUser = useUser()
  // const currentProfile = useProfile()

  const isCurrentUser = currentUser?.id === props.user.id
  const user = isCurrentUser ? currentUser : props.user // to refresh user info after update

  debug('Rendering Profile for', user.username, user.name, props)

  // Under the same key as the grid (`ProfilesHome`), so the bookmark is right at once when opened from it.
  const {data: starredUsers, refresh: refreshStars} = useGetter('star', currentUser?.id, getStars)
  const starredUserIds = starredUsers?.map((u) => u.id)

  const {hiddenProfiles} = useHiddenProfiles()
  const isHiddenFromMe = hiddenProfiles?.some((v) => v.id === user.id)

  // const { data, refresh } = useAPIGetter('get-likes-and-ships', {
  //   userId: user.id,
  // })
  // const { likesGiven, likesReceived, ships } = data ?? {}
  //
  // const liked =
  //   !!currentUser &&
  //   !!likesReceived &&
  //   likesReceived.map((l) => l.user_id).includes(currentUser.id)
  // const likedBack =
  //   !!currentUser &&
  //   !!likesGiven &&
  //   likesGiven.map((l) => l.user_id).includes(currentUser.id)

  // const shipped =
  //   !!ships && hasShipped(currentUser, fromProfilePage?.user_id, user.id, ships)

  // const areCompatible =
  //   !!currentProfile && areGenderCompatible(currentProfile, profile)

  // Allow everyone to message everyone for now
  const showMessageButton = !embedded // liked || likedBack || !areCompatible

  // Members-only profiles are the default here (see `profiles.visibility`), and the gate is enforced
  // on the server: what arrives for a signed-out visitor is a display name and nothing else. This
  // flag decides what to *draw*, not what to hide — see common/profiles/visibility.
  // The gate is read off the row's shape, not off `visibility`: a members-only profile whose owner
  // made some fields public arrives with those fields, and is drawn (docs/profile-visibility.md).
  const isProfileVisible = currentUser || !isIdentityOnlyProfile(profile)

  // Not asked for when the profile is gated: "last online" is still something about the person, and
  // a request in the network tab is a request whether or not anything renders from it.
  const {data: userActivity} = useUserActivity(isProfileVisible && !partial ? user?.id : undefined)

  // A draft is drawn as a signed-out reader gets it, through the same context as a preview, but it is
  // not one: its photos open and its links work.
  const viewAs = useViewAs()
  const previewing = !!viewAs && !draft
  const {ref: heroRef, scrolledPast: scrolledPastHero} = useScrolledPast<HTMLDivElement>()
  // In the two-column layout the top bar scrolls away with the page instead of sticking: the Details
  // rail pins at the top of the viewport there, and a bar stuck over it would hide its heading.
  const [twoColumns, setTwoColumns] = useState(false)

  // One set of photos for the hero and the rows under the bio: they split it between them, and one
  // lightbox pages through it in the order the page shows it (see useProfilePhotos).
  const photos = useProfilePhotos(profile, {embedded})

  // const isCurrentUser = currentUser?.id === user.id

  return (
    <>
      {/* The bar sticks to the viewport top, which on native sits under the Android/iOS status bar.
          `--tnh` is that inset (globals.css): the bar pins at `top-0` and carries the inset as its
          own padding, so its background fills the status-bar strip while its buttons stay clear of
          the native nav. The variable is 0 in a browser, so one rule covers both.
          The negative top margin undoes `body.safe-top` (_document.tsx), which already pads the page
          by the same inset: without it the bar, in its unstuck position at the top of the page, sat
          *below* that padding and added its own, so the app opened on a status-bar-height black
          strip above the buttons. Pulled up by the inset, the bar starts at the viewport top in flow
          exactly as it does once stuck, and the browser (inset 0) is unchanged.
          `hides-on-scroll` slides it away on the same cue as the mobile bottom nav — down while
          reading, back on the first scroll up — so it never sits on a line someone is reading.
          In the two-column layout it is neither sticky nor sliding: see `twoColumns`.
          `z-20` applies either way: `backdrop-blur-sm` makes the bar a stacking context, so the z-index of
          the actions dropdown only counts inside it, and without one on the bar the positioned photos
          further down paint over the open menu and take its clicks. */}
      {!draft && (
        <div
          className={cn(
            'bg-surface/95 border-line z-20 mb-6 -mt-(--tnh) flex items-center border-b px-4 sm:px-9 py-2 pt-[calc(0.5rem+var(--tnh))] backdrop-blur-sm',
            twoColumns ? 'relative' : 'hides-on-scroll sticky top-0',
          )}
          // In a "view as" preview the bar is drawn as the previewed reader gets it, and its buttons
          // would act as the owner, so it is inert. It stays the first thing on the page — the
          // preview's own controls go *under* it (`previewBar`), not above: the bar is built to sit
          // flush under the native status bar, and anything placed before it was covered by it there.
          inert={previewing}
          style={{
            borderBottomWidth: '1px',
            gap: '10px',
          }}
        >
          <div className="flex w-full items-center gap-2">
            {embedded ? (
              // Where Back sits on the full page: the panel's way out is to the full-width profile.
              // The one action that matters here, so it is named, in the pill every other control in
              // the bar has (it was an unlabelled expand icon in a rounded square).
              // `quiet`, the hairline of the "…" at the other end of the bar, not `secondary`
              // (2026-12-09): the white ink outline made it the loudest thing in the panel, above the
              // member's own name.
              <Link
                href={`/${user.username}`}
                className={cn(buttonClass('sm', 'quiet'), 'mr-3 shrink-0 gap-1.5')}
                title={t('messages.profile_panel.open_full', 'Open full profile')}
                data-testid="chat-profile-panel-expand"
              >
                <ArrowsPointingOutIcon className="size-icon-xs" aria-hidden="true" />
                {t('messages.profile_panel.open_profile', 'Open profile')}
              </Link>
            ) : (
              // On a phone too (2026-12-07): it was hidden under `sm`, and a member who opened a
              // profile from a space's directory, seeing no way back, pressed "People" in the bottom
              // bar, which is the general directory and not the space they came from. Android has
              // its system gesture; an iPhone and a phone's browser have only the edge swipe.
              // There it is a control of the bar's own kind, as tall and as outlined as the ones at
              // the right: the bare chevron of wider screens was the faintest thing in the row.
              <>
                <BackButton variant="button" className="sm:hidden" />
                <BackButton className="max-sm:hidden" />
              </>
            )}

            {/* Identity fades in once the hero is gone, so who you are reading about — and how to reach
              them — stays on screen all the way down the page. */}
            {/* The name is shown only where it has room for a few letters (2026-12-07): this box takes
              what the buttons leave (`flex-1`) and is a container, and under 5rem the name is not
              drawn. On a 390px phone the bar's buttons leave about 20px, where it read "Inè…". */}
            <div
              className={cn(
                '@container flex min-w-0 flex-1 items-center gap-2.5 transition-opacity duration-(--duration-fast)',
                scrolledPastHero ? 'opacity-100' : 'pointer-events-none opacity-0',
              )}
              aria-hidden={!scrolledPastHero}
            >
              {/*{profile.pinned_url && (*/}
              {/*  <Image*/}
              {/*    src={profile.pinned_url}*/}
              {/*    height={64}*/}
              {/*    width={64}*/}
              {/*    sizes="32px"*/}
              {/*    alt=""*/}
              {/*    className="h-8 w-8 flex-none rounded-lg object-cover"*/}
              {/*  />*/}
              {/*)}*/}
              {/* Nudged down: the heading serif draws its letters above the middle of its line box,
                so centred by the box it sat visibly higher than the buttons beside it. */}
              <span className="font-heading truncate text-lead font-medium translate-y-0.5 @max-[5rem]:hidden">
                {user.name}
              </span>
            </div>

            <div className="ml-auto flex items-center gap-2">
              <ProfileHeaderActions
                user={user}
                profile={profile}
                starredUserIds={starredUserIds ?? []}
                refreshStars={refreshStars}
                showMessageButton={showMessageButton}
                refreshProfile={refreshProfile}
                isHiddenFromMe={isHiddenFromMe}
                isProfileVisible={!!isProfileVisible}
                embedded={embedded}
              />
            </div>
          </div>
        </div>
      )}

      {/* The preview's controls: which reader, and the way out. The only interactive thing on the
          page while previewing. */}
      {previewBar}

      <div className="mx-auto w-full px-4 sm:px-8 pb-6 pt-0" inert={previewing}>
        <div className="relative" ref={heroRef}>
          {/* Gradient overlay */}
          {/*<div*/}
          {/*  style={{*/}
          {/*    position: 'absolute',*/}
          {/*    inset: 0,*/}
          {/*    pointerEvents: 'none',*/}
          {/*    background: `radial-gradient(ellipse 55% 70% at 100% 30%, rgba(193,127,62,0.07) 0%, transparent 65%), radial-gradient(ellipse 30% 40% at 0% 90%, rgba(193,127,62,0.05) 0%, transparent 55%)`,*/}
          {/*  }}*/}
          {/*/>*/}
          {/* First letter of name */}
          {/* Hung off the top of the band rather than centred in it: the rule above "Looking for" is
              drawn over whatever sits behind it, and a letter centred on the band lands square on
              that rule at every width — it read as a struck-through glyph rather than a watermark.
              Anchoring to the top keeps it beside the name, where it belongs, and the size is capped
              so that even the shortest hero (no tagline, no keywords) still has room for it above
              the rule. The small negative shift lets the glyph's cap height, not its empty line-box
              top, sit level with the eyebrow. */}
          {/* Removed: a watermark of the initial, at 4% of the accent, was too faint to read as a
              decision and showed as a stray glyph above the photo. */}
          <div className={cn('relative min-w-0', appear && 'animate-profile-appear')}>
            <ProfileHero
              user={user}
              userActivity={userActivity}
              profile={profile}
              simpleView={!!fromProfilePage}
              isHiddenFromMe={isHiddenFromMe}
              locked={!isProfileVisible}
              refreshProfile={refreshProfile}
              embedded={embedded}
              photos={photos}
              partial={partial}
            />
          </div>
        </div>
        {partial ? (
          <div className="animate-pulse">
            <ProfileContentSkeleton />
          </div>
        ) : isProfileVisible ? (
          <ProfileContent
            user={user}
            userActivity={userActivity}
            profile={profile}
            refreshProfile={refreshProfile}
            fromProfilePage={fromProfilePage}
            fromSignup={fromSignup}
            embedded={embedded}
            onTwoColumnsChange={setTwoColumns}
            photos={photos}
            draft={draft}
            // likesGiven={likesGiven ?? []}
            // likesReceived={likesReceived ?? []}
            // ships={ships ?? []}
            // refreshShips={refresh}
          />
        ) : (
          <MembersOnlyPanel name={user.name} />
        )}
        {photos.lightbox}
      </div>
      {/*{areCompatible &&*/}
      {/*  ((!fromProfilePage && !isCurrentUser) ||*/}
      {/*    (fromProfilePage && fromProfilePage.user_id === currentUser?.id)) && (*/}
      {/*    <Row className="right-0 mr-1 self-end lg:bottom-6">*/}
      {/*      <LikeButton targetProfile={profile} liked={liked} refresh={refresh} />*/}
      {/*    </Row>*/}
      {/*  )}*/}
      {/*{fromProfilePage &&*/}
      {/*  fromProfilePage.user_id !== currentUser?.id &&*/}
      {/*  user.id !== currentUser?.id && (*/}
      {/*    <Row className="sticky bottom-[70px] right-0 mr-1 self-end lg:bottom-6">*/}
      {/*      <ShipButton*/}
      {/*        shipped={shipped}*/}
      {/*        targetId1={fromProfilePage.user_id}*/}
      {/*        targetId2={user.id}*/}
      {/*        refresh={refresh}*/}
      {/*      />*/}
      {/*    </Row>*/}
      {/*  )}*/}
    </>
  )
}

/**
 * What a signed-out visitor gets instead of the profile.
 *
 * The grey bars this replaces were a lie in two directions: they mimicked three lines of hidden text
 * that may not exist, and they implied the rest of the page was merely unrendered when in fact none
 * of it was ever sent. Saying plainly what is behind the gate — and that the same gate is on by
 * default for their own profile — is both honest and a better argument for signing up than a
 * teaser is.
 */
function MembersOnlyPanel(props: {name: string}) {
  const {name} = props
  const t = useT()

  return (
    <Col
      data-testid="profile-members-only"
      className="border-line bg-surface mt-10 w-full max-w-xl gap-5 rounded-card border p-7"
    >
      <Row className="text-fg-subtle microcaps items-center gap-2">
        <LockClosedIcon className="size-icon-xs flex-none" />
        {t('profile.info.members_only_label', 'Members only')}
      </Row>

      <div className="font-heading text-fg text-title">
        {t('profile.info.members_only_title', '{name} shares their profile with members only.', {
          name,
        })}
      </div>

      <div className="text-fg-muted max-w-[46ch] text-body leading-relaxed">
        {t(
          'profile.info.members_only_body',
          'Their photos, their story and what they are looking for are for members to read, not for the open web.',
        )}
      </div>

      <Col className="gap-3 pt-1 sm:max-w-sm">
        <SignUpButton text={t('profile.info.signup_to_see', signupMessage)} />
        <div className="text-fg-subtle text-small">
          {t('profile.info.already_member', 'Already a member?')}{' '}
          <button type="button" className={linkClass} onClick={promptSignIn}>
            {t('profile.info.sign_in', 'Sign in')}
          </button>
        </div>
      </Col>
    </Col>
  )
}

export function ProfileInfoSkeleton() {
  return (
    <>
      <div
        // The real bar's padding and the height of its controls (`py-2`, 36px), so the page does not
        // step when the profile arrives. It was `py-4` around 28px, 8px taller than the bar.
        className="bg-surface border-line mb-6 flex items-center border-b px-4 sm:px-9 py-2"
        style={{
          borderBottomWidth: '1px',
          gap: '10px',
        }}
      >
        <div className="flex w-full items-center gap-2 min-h-9">
          <BackButton variant="button" className="sm:hidden" />
          <BackButton className="max-sm:hidden" />
        </div>
      </div>

      {/* Mirrors the hero (square gallery + identity) and the two-column body, so nothing jumps on load. */}
      <div className="mx-auto w-full px-4 sm:px-8 pb-6 pt-0 animate-pulse">
        <div className="flex flex-col gap-8 md:flex-row md:gap-10">
          <Col className="flex-none gap-3" style={{width: 260}}>
            <div className="bg-surface-sunken aspect-square w-full rounded-card" />
            <Row className="gap-2">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="bg-surface-sunken size-13 rounded-field" />
              ))}
            </Row>
          </Col>
          <Col className="min-w-40 flex-1 gap-3 py-1">
            <div className="bg-surface-sunken h-11 w-2/3 max-w-80 rounded-detail" />
            <div className="bg-surface-sunken h-4 w-1/2 max-w-55 rounded-detail" />
            <Row className="gap-2 flex-wrap py-2 max-w-full sm:max-w-125">
              <div className="bg-surface-sunken h-7 w-16 rounded-full" />
              <div className="bg-surface-sunken h-7 w-20 rounded-full" />
              <div className="bg-surface-sunken h-7 w-14 rounded-full" />
              <div className="bg-surface-sunken h-7 w-24 rounded-full" />
            </Row>
            <div className="bg-surface-sunken h-16 w-full max-w-85 rounded-card" />
          </Col>
        </div>

        <ProfileContentSkeleton />
      </div>
    </>
  )
}

/**
 * The outline of what is under the hero: Compatibility and the bio, and the Details rail. The headings
 * are real ones around a bar, so that the content arrives where its outline stood.
 */
function ProfileContentSkeleton() {
  const heading = <span className="bg-surface-sunken inline-block h-5 w-36 rounded-detail" />
  return (
    <div
      aria-hidden
      className="mt-10 grid grid-cols-1 items-start gap-x-12 gap-y-14 lg:grid-cols-[minmax(0,650px)_minmax(300px,1fr)]"
    >
      <Col className="gap-14">
        <Section title={heading}>
          <Col className="gap-3">
            <div className="bg-surface-sunken h-7 w-24 rounded-detail" />
            <div className="bg-surface-sunken h-1 w-full rounded-full" />
            {/* The two links under the bar, each a bar in a line of its own text size. */}
            <span className="text-small">
              <span className="bg-surface-sunken inline-block h-3 w-32 rounded-detail" />
            </span>
            <span className="text-caption">
              <span className="bg-surface-sunken inline-block h-3 w-28 rounded-detail" />
            </span>
          </Col>
        </Section>
        <Section title={heading}>
          <Col className="gap-3">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="bg-surface-sunken h-4 w-full rounded-detail" />
            ))}
            <div className="bg-surface-sunken h-4 w-2/3 rounded-detail" />
          </Col>
        </Section>
      </Col>

      <div>
        <RailHeading>{heading}</RailHeading>
        {[...Array(6)].map((_, i) => (
          <div key={i} className="grid grid-cols-[84px_minmax(0,1fr)] items-center gap-x-4 py-3.5">
            <div className="bg-surface-sunken h-3 w-14 rounded-detail" />
            <div className="bg-surface-sunken h-4 w-3/5 rounded-detail" />
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * The attribute rail's contents. Extracted so the rail can sit in its own grid area between the two
 * halves of the prose column without the JSX becoming unreadable.
 */
function RailBlocks(props: {
  profile: Profile
  userActivity?: UserActivity
  isCurrentUser: boolean
  // The classes that split the rail into two columns, or none. See `railColumnsClass`.
  columnsClass: string
}) {
  const {profile, userActivity, isCurrentUser, columnsClass} = props
  const t = useT()
  // Two columns whenever two readable ones fit in the rail's own width, wherever it is: beside the
  // bio on a wide screen, full width under the bio, or in the profile panel beside a chat. Keyed to
  // the window it split by screen size alone, cutting the panel's narrow rail into slivers and
  // leaving a full-width rail under the bio in one long column. Until measured, the old window
  // breakpoint stands in.
  // The rail used to measure its own width for this. `ProfileContent` now works the width out from
  // the layout it picked and passes the classes down: it has to know the rail's height in the
  // side-by-side layout before the browser paints (see useProseCarriesRail), and a width the rail
  // measured for itself arrived one render too late for that.

  // Blocks are spaced apart rather than divided inside a shared panel — with no card there is nothing
  // for a divider to belong to, and whitespace is what separates the sections on the left too.
  //
  // Two column blocks stacked, rather than one column flow or two hand-assigned columns. Details is
  // reliably several times taller than everything else put together, so giving it a column of its
  // own set the rail's height from its longest block and left the other column half empty — a rail
  // you had to scroll while it had space to spare beside it. Balancing everything as one flow fixed
  // the height but ran Details into the sections below it, so one column read attributes while the
  // other had already moved on to interests. Splitting Details evenly on its own and starting the
  // rest under it keeps both: half the height, and one thing at a time across the rail.
  return (
    <div>
      {/* Full width because the block under it is: this heads both columns of Details, not one. */}
      <RailHeading>{t('profile.details', 'Details')}</RailHeading>

      {/* The rows are individually atomic, so the split lands between two attributes, and the two
          halves come out level because this block is balanced on its own. No padding of its own at
          either end — every row brings the same 16px, which is what makes the top of column two
          match the top of column one — so the gap below is `mb-6` plus that row padding, landing on
          the same 40px every other block is spaced by.
          (Row padding is 10px now that the rows have no rules between them; see `AboutRow`.) */}
      <div className={cn('mb-6 overflow-hidden', columnsClass)}>
        <ProfileAbout
          profile={profile}
          userActivity={userActivity}
          isCurrentUser={isCurrentUser}
          omitConnectionGoals
        />
      </div>

      {/* Everything below Details is short enough to stay whole, so these balance as blocks: the
          browser fills the shorter column next and no section is ever cut in two. */}
      <div className={cn('[&>*:last-child]:mb-0', columnsClass)}>
        {/* First under Details (Martin, 2026-12-10), where it was last, after Links: to a
            covid-conscious reader the ticks and the notes are among the first things to check. Still
            its own section and not rows of Details: it is not a demographic attribute
            (docs/covid-conscious-space.md §10). */}
        {hasAccessibility(profile) && (
          <RailSection title={t('profile.health_accessibility', 'Health and accessibility')}>
            <ProfileAccessibility profile={profile} />
          </RailSection>
        )}

        {!!profile.interests?.length && (
          <RailSection title={t('profile.interests', 'Interests')}>
            <ProfileInterests profile={profile} />
          </RailSection>
        )}

        {!!profile.causes?.length && (
          <RailSection title={t('profile.causes', 'Causes')}>
            <ProfileCauses profile={profile} />
          </RailSection>
        )}

        {hasPersonality(profile) && (
          <RailSection title={t('profile.personality', 'Personality')}>
            <ProfilePersonality profile={profile} />
          </RailSection>
        )}

        {/* Big Five is a row of the Personality section above, not a section of its own. */}

        {/* Handles and online communities share one block, as they share one section of the form:
            where you broadcast, then where you gather. */}
        {((profile.links && Object.keys(profile.links).length > 0) ||
          hasOnlineCommunities(profile)) && (
          <RailSection title={t('profile.links', 'Links')}>
            <Col className="gap-3">
              <ProfileLinks profile={profile} />
              <ProfileOnlineCommunities profile={profile} />
            </Col>
          </RailSection>
        )}
      </div>
    </div>
  )
}

/**
 * A block of the attribute rail: label, rule, content — the same object as `Section` on the left, with
 * a rule added because the rail's rows are also rule-separated and the heading needs to sit outside
 * that run rather than look like the first of them.
 *
 * No card. `bg-canvas-50` is the elevated-surface token and should mean "raised, or you can act on
 * this"; the rail is reference text, the same class of thing as the bio beside it. Boxing one and not
 * the other was the last place two visual languages ran side by side on this page.
 *
 * Spacing is a bottom margin rather than a parent `gap` because the rail is a column flow at `3xl`,
 * where there is no gap to inherit. Sections stay whole when that flow splits — a break through
 * Interests would strand a middot. Details is the exception and is composed by hand in `RailBlocks`.
 */
function RailSection(props: {title?: ReactNode; children: ReactNode}) {
  const {title, children} = props
  if (children == null) return null
  return (
    // `mt-0!`: headings carry a 1.5rem top margin from the global type styles, which collapses out
    // through this block. Between two sections it vanishes into the larger gap below them, but at
    // the top of a column flow it is the only margin there, and it started column one that much
    // lower than column two. Spacing between sections is unchanged — it was never coming from here.
    <div className="mb-10 min-w-0 break-inside-avoid [&_h2]:mt-0!">
      {title != null && <RailHeading>{title}</RailHeading>}
      {/* Every section gets the same breathing room under its rule. The sections that are not
          row-based — interests, causes, Big Five, links — have no padding of their own and sat hard
          against the rule without it. Details is the one that does, and heads its own rows in
          `RailBlocks` so that padding is the same in every column it breaks into. */}
      <div className={cn(title != null && 'pt-4')}>{children}</div>
    </div>
  )
}

/**
 * The label-and-rule that heads a rail block. Its own component because the Details heading sits
 * outside the column block it heads (see `RailBlocks`) and must still be the same object as the
 * headings inside one. `break-after-avoid` keeps a heading from being stranded at the foot of a
 * column, which reads as a section with nothing in it.
 */
function RailHeading(props: {children: ReactNode}) {
  return (
    <div className="break-inside-avoid break-after-avoid">
      <SectionHeading className="mb-3!">{props.children}</SectionHeading>
      <div className="border-line border-t" />
    </div>
  )
}

const BIO_COLUMN_PX = 650
const RAIL_GAP_PX = 48 // gap-x-12
const RAIL_MIN_PX = 300
/**
 * Two Details columns of at least 400px and their 40px gap (gap-x-10). Narrower than that, each row's
 * label and value squeeze against each other and the values wrap a word or two per line.
 */
const RAIL_TWO_COLUMNS_MIN_PX = 2 * 400 + 40
/**
 * Three such columns. Only a rail that has the page to itself on a wide screen gets here (the one
 * that gave up its column, see useProseCarriesRail): split in two it left each half some 800px wide,
 * with a diet note running past a hundred characters a line and short values lost under long rules.
 */
const RAIL_THREE_COLUMNS_MIN_PX = 3 * 400 + 2 * 40
const RAIL_COLUMN_GAP_PX = 40 // gap-x-10
/** 650px bio track + 48px gap + 300px rail. */
const DETAILS_BESIDE_BIO_MIN_PX = BIO_COLUMN_PX + RAIL_GAP_PX + RAIL_MIN_PX
/** The space between the two prose blocks, and between each of them and the rail: gap-14. */
const PROSE_GAP_PX = 56
/**
 * How far the rail may run past the end of the prose beside it. Further than this and the page reads
 * as one column with a blank one next to it, so the rail takes the full width instead (see
 * useProseCarriesRail). About a third of a laptop screen: a rail that ends a little after the prose
 * is unremarkable, one that goes on for another screen is not.
 */
const RAIL_MAX_OVERHANG_PX = 320

// Literal class strings (Tailwind only generates what it can read). The two-column set is the old
// `lg:` set unprefixed; the window set is that same layout keyed to the `lg` breakpoint. Each set
// carries its own display and gaps: unprefixed classes that set the same property tie, and the
// stylesheet's order, not the class list's, picks the winner.
// `grid-rows-[auto_1fr]` (2026-12-05): the rail spans both rows, and when it is taller than the two
// prose blocks together (it may be, by up to RAIL_MAX_OVERHANG_PX) the grid has to put the extra
// height in a row. With two `auto` rows it split it between them, so half of it opened as a blank
// band between the first prose block and the second: a profile with a short left column showed up
// to 160px of nothing between Compatibility and Endorsements. A first row as tall as its content
// and a second that takes what is left puts all of it under the last block, where the column ends
// anyway.
const CONTENT_LAYOUT_TWO_COLUMNS = {
  grid: 'grid grid-cols-[minmax(0,650px)_minmax(300px,1fr)] grid-rows-[auto_1fr] items-start gap-x-12 gap-y-14',
  bio: 'col-start-1 row-start-1',
  rail: 'sticky top-6 col-start-2 row-span-2 row-start-1',
  rest: 'col-start-1 row-start-2',
}
const CONTENT_LAYOUT_BY_WINDOW = {
  grid: 'flex flex-col gap-14 lg:grid lg:grid-cols-[minmax(0,650px)_minmax(300px,1fr)] lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-12 lg:gap-y-14',
  bio: 'lg:col-start-1 lg:row-start-1',
  rail: 'lg:sticky lg:top-6 lg:col-start-2 lg:row-span-2 lg:row-start-1',
  rest: 'lg:col-start-1 lg:row-start-2',
}
const CONTENT_LAYOUT_STACKED = {
  grid: 'flex flex-col gap-14',
  bio: '',
  rail: '',
  rest: '',
}

function ProfileContent(props: {
  user: User
  userActivity?: UserActivity
  profile: Profile
  refreshProfile: () => void
  fromProfilePage?: Profile
  fromSignup?: boolean
  // See ProfileInfo's prop of the same name.
  embedded?: boolean
  // Told whether the rail currently sits beside the prose; see ProfileInfo's `twoColumns`.
  onTwoColumnsChange?: (twoColumns: boolean) => void
  // Shared with the hero; see ProfileInfo.
  photos: ProfilePhotos
  // See ProfileInfo's prop of the same name.
  draft?: boolean
  // likesGiven: LikeData[]
  // likesReceived: LikeData[]
  // ships: ShipData[]
  // refreshShips: () => Promise<void>
}) {
  const {
    user,
    userActivity,
    profile,
    refreshProfile,
    fromProfilePage,
    fromSignup,
    embedded,
    onTwoColumnsChange,
    photos,
    draft,
    // likesGiven,
    // likesReceived,
    // ships,
    // refreshShips,
  } = props

  const currentUser = useUser()
  const isCurrentUser = currentUser?.id === user.id
  const t = useT()

  // Details sits beside the bio only when the bio still gets its full ~80-character measure (the
  // 650px track) next to the 300px rail; narrower, it drops under the bio. Measured on this block,
  // not the window, so the profile panel beside a chat follows the same rule. Until measured, the
  // old window breakpoint stands in, so the first paint matches the usual result.
  const contentRef = useRef<HTMLDivElement>(null)
  const contentSize = useElementSize(contentRef)
  const wideEnough = !!contentSize && contentSize.width >= DETAILS_BESIDE_BIO_MIN_PX
  // Width is not enough on its own: the prose also has to be tall enough to stand beside the rail.
  // A reader may get no bio (none written, or not shared with them) and, signed out, no prompts or
  // endorsements either, while the rail runs to a screen and a half — a full column of attributes
  // next to an empty one. So the rail may overrun the prose by RAIL_MAX_OVERHANG_PX at most; past
  // that it stacks exactly as on a narrow screen, where it has the width to split in two and comes
  // out about half as tall. Measured rather than worked out from the profile, since what fills
  // either column depends on who is reading. The first paint guesses from the bio.
  const bioRef = useRef<HTMLDivElement>(null)
  const restRef = useRef<HTMLDivElement>(null)
  const railRef = useRef<HTMLDivElement>(null)
  // A bio cleared in the editor is stored as a document with one empty paragraph, not as null: it
  // is no bio, and "About me" over an empty block is not drawn (2026-12-05).
  const hasBio = !isRichTextEmpty(profile.bio as JSONContent | string | null)
  const {carries: proseCarriesRail, probing} = useProseCarriesRail([bioRef, restRef], railRef, {
    enabled: wideEnough,
    proseGap: PROSE_GAP_PX,
    maxOverhang: RAIL_MAX_OVERHANG_PX,
    initial: hasBio,
  })
  const layout = !contentSize
    ? proseCarriesRail
      ? CONTENT_LAYOUT_BY_WINDOW
      : CONTENT_LAYOUT_STACKED
    : wideEnough && proseCarriesRail
      ? CONTENT_LAYOUT_TWO_COLUMNS
      : CONTENT_LAYOUT_STACKED
  // The rail scrolls with the page until an edge reaches the viewport's, then holds — see
  // useStickyRail. 24px either side matches `top-6`.
  // `probing` is the side-by-side layout drawn for one commit to be measured, never painted: nothing
  // outside this block should react to it.
  useStickyRail(railRef, {
    enabled: layout !== CONTENT_LAYOUT_STACKED && !probing,
    top: 24,
    bottom: 24,
  })
  const twoColumns = layout === CONTENT_LAYOUT_TWO_COLUMNS && !probing
  useEffect(() => {
    onTwoColumnsChange?.(twoColumns)
  }, [twoColumns, onTwoColumnsChange])
  // On the profile page (not the panel beside a chat) the bio column also grows until sidebar plus
  // bio cover half the window, so on a wide screen the profile's main column isn't the narrow one.
  // The rail keeps at least its 300px. Re-read whenever this block resizes, which a window resize or
  // a sidebar collapse both cause.
  const bioColumnPx =
    !embedded && wideEnough && contentSize && contentRef.current
      ? Math.min(
          Math.max(
            BIO_COLUMN_PX,
            window.innerWidth / 2 - contentRef.current.getBoundingClientRect().left,
          ),
          contentSize.width - RAIL_GAP_PX - RAIL_MIN_PX,
        )
      : undefined
  // The width the prose has beside the rail, kept when the rail gives up its column on a screen
  // that had room for both: the prose stays a readable measure under a full-width rail instead of
  // stretching to it (and the sign-up button with it), and is the same height in both layouts.
  const proseMeasurePx = wideEnough ? Math.round(bioColumnPx ?? BIO_COLUMN_PX) : undefined
  const proseStyle =
    proseMeasurePx && layout === CONTENT_LAYOUT_STACKED ? {maxWidth: proseMeasurePx} : undefined
  // Derived from the layout rather than measured on the rail, so it is right in the same render
  // that moves the rail. Before anything is measured, a window breakpoint stands in: the one at
  // which a rail beside the bio, or one under it, usually has the room.
  const railWidthPx = !contentSize
    ? undefined
    : layout === CONTENT_LAYOUT_TWO_COLUMNS
      ? contentSize.width - (proseMeasurePx ?? BIO_COLUMN_PX) - RAIL_GAP_PX
      : contentSize.width
  const railColumns =
    railWidthPx == null
      ? undefined
      : railWidthPx >= RAIL_THREE_COLUMNS_MIN_PX
        ? 3
        : railWidthPx >= RAIL_TWO_COLUMNS_MIN_PX
          ? 2
          : 1
  const railColumnsClass =
    railColumns == null
      ? layout === CONTENT_LAYOUT_STACKED
        ? 'xl:columns-2 xl:gap-x-10'
        : '3xl:columns-2 3xl:gap-x-10'
      : railColumns === 3
        ? 'columns-3 gap-x-10'
        : railColumns === 2
          ? 'columns-2 gap-x-10'
          : ''
  // Under a rail that is stacked and split, the signed-out button is as wide as the rail's first
  // column, so it ends on the rule above it. At the prose measure it stopped part-way into the next
  // column, lined up with nothing: that measure is for text, and signed out there may be none.
  const signUpMaxWidthPx =
    layout === CONTENT_LAYOUT_STACKED &&
    railWidthPx != null &&
    railColumns != null &&
    railColumns > 1
      ? Math.floor((railWidthPx - (railColumns - 1) * RAIL_COLUMN_GAP_PX) / railColumns)
      : undefined
  const {answeredQuestions} = useCompatibilityQuestionGroups(user.id)
  // In a "view as" preview the answers and endorsements are still fetched with the owner's own
  // session, so the two sections are left out here when the previewed audience would not get them.
  const viewAs = useViewAs()
  const showCompatibilityPrompts =
    currentUser && !viewAs?.hidden.has('answers') && (isCurrentUser || answeredQuestions.length > 0)

  return (
    <>
      {/* Prose on the left, attributes in a sticky rail on the right. Prose is capped at a readable
          measure and the rail takes whatever is left, so wide screens widen the attributes instead of
          opening a gutter between the two columns.

          The prose is split into two grid areas rather than one column so that stacking order on
          mobile can differ from column order on desktop. Flattened into a single column the old DOM
          order put the entire rail after Connect, which buried Details — a top-five thing to check —
          under everything ranked below it. Explicit row/column placement at `lg` keeps the desktop
          layout identical while mobile reads bio → details → prompts → endorsements → connect. */}
      <div
        ref={contentRef}
        className={cn('mt-10', layout.grid)}
        style={
          bioColumnPx && layout === CONTENT_LAYOUT_TWO_COLUMNS
            ? {gridTemplateColumns: `${Math.round(bioColumnPx)}px minmax(${RAIL_MIN_PX}px, 1fr)`}
            : undefined
        }
        data-testid="profile-content"
      >
        {/* `empty:hidden`: with nothing in it (no bio for this reader, no score, no photos) the
            column is still a flex item when stacked, and its gap pushed the rail down by 56px. */}
        <Col
          ref={bioRef}
          className={cn('min-w-0 gap-14 empty:hidden', layout.bio)}
          style={proseStyle}
        >
          {/* The number most readers come for, ahead of the prose it summarises. Renders nothing on
              your own profile or signed out. */}
          {/* Not in a "view as" preview either: the score is between two members, and the stand-in
              reader is not one. */}
          {!isCurrentUser && !viewAs && <CompatibilityOverview profile={profile} />}

          {hasBio && (
            <Section title={t('profile.bio.about_me', 'About me')}>
              <ProfileBio
                isCurrentUser={isCurrentUser}
                profile={profile}
                refreshProfile={refreshProfile}
                fromProfilePage={fromProfilePage}
              />
            </Section>
          )}

          {/* Why they are vegan, why they live for others: the space fields' own sections, read
              right after the bio and before the photos (so bio, then this, then Details on a
              phone). They were a grey comma-joined line under the Diet row until 2026-12-05. */}
          <ProfileSpaceSections profile={profile} isCurrentUser={isCurrentUser} />

          {/* The rest of the photos, in rows under the bio rather than as thumbnails beside the
              hero: here they are large enough to be looked at instead of counted. */}
          {/* Only those the hero did not take: on a wide band it shows as many as fit beside the
              text, and the rows hold the rest, so no photo is shown twice. */}
          {/* In the panel beside a chat too: there the hero keeps to one photo, so all the others
              are here. */}
          <ProfilePhotoRows
            rows={photos.rows}
            ready={photos.shapesReady}
            firstPosition={photos.heroPhotos.length + 1}
            descriptions={profile.image_descriptions as Record<string, string>}
            onSelect={photos.isLocked ? undefined : photos.openUrl}
          />
        </Col>

        {/* Pinned beside the prose. Taller than the viewport, it travels with the page until its
            bottom (scrolling down) or its top (scrolling up) is in view, then holds — one scroll for
            the whole page rather than a second scroll area inside the rail. Once wide enough for two
            readable columns it splits, which roughly halves its height.
            `row-span-2` gives the sticky element a containing block taller than itself, which is what
            it needs to have anywhere to travel. */}
        {/* Earlier the rail was capped at the viewport's height and scrolled within itself
            (ScrollPanel, with a fade and a scroll-down chevron to announce the hidden part). Two
            scroll areas side by side made the wheel's target depend on the pointer, and the end of
            the rail was easy to miss. */}
        <div ref={railRef} className={layout.rail}>
          <RailBlocks
            profile={profile}
            userActivity={userActivity}
            isCurrentUser={isCurrentUser}
            columnsClass={railColumnsClass}
          />
        </div>

        {/* `empty:hidden` for a draft, which has nothing here: see the bio column above. */}
        <Col
          ref={restRef}
          className={cn('min-w-0 gap-14 empty:hidden', layout.rest)}
          style={proseStyle}
        >
          {showCompatibilityPrompts && (
            <Section
              title={
                isCurrentUser
                  ? t('answers.display.your_prompts', 'Compatibility prompts')
                  : t('answers.display.user_prompts', 'Compatibility prompts', {
                      name: shortenName(user.name),
                    })
              }
            >
              <ProfileAnswers
                isCurrentUser={isCurrentUser}
                user={user}
                fromSignup={fromSignup}
                fromProfilePage={fromProfilePage}
                profile={profile}
              />
            </Section>
          )}

          {/* Endorsements and Connect are one movement — what others vouch for, then how to reach out —
              so they sit closer to each other than to the sections above. Nested rather than given a
              margin: the parent's gap would still apply between siblings and fight it.
              Gated on `currentUser` because an empty wrapper is still a flex item, and would add a
              phantom 56px gap for logged-out visitors. */}
          {currentUser && (
            <Col className="min-w-0 gap-8">
              {/* No wrapper surface: the section supplies its own — a dashed invitation while empty, the
                  endorsements themselves once there are any. A box around either just doubles the border. */}
              {!viewAs?.hidden.has('endorsements') && (
                <Section title={t('profile.comments.section_title', 'Endorsements')}>
                  <ProfileCommentSection
                    onUser={user}
                    profile={profile}
                    currentUser={currentUser}
                    simpleView={!!fromProfilePage}
                  />
                </Section>
              )}

              {/* Renders its own sections — reaching out and signalling interest privately are two
                  separate things to do, and each gets the same heading as everything else here. */}
              {!isCurrentUser && (
                <ConnectActions user={user} profile={profile} hideMessageButton={embedded} />
              )}
              {/* Where Connect sits for everyone else: the owner sees their own reply figures, with
                  the counts nobody else is sent. Not in a "view as" preview, which shows what that
                  audience gets instead (the Connect section, drawn as their reader). */}
              {isCurrentUser && !viewAs && !embedded && profile.reply_stats?.own && (
                <Section title={t('profile.reply_stats.own_title', 'Your replies')}>
                  <OwnReplyStats stats={profile.reply_stats} />
                </Section>
              )}
            </Col>
          )}
          {!currentUser && !draft && (
            <div style={signUpMaxWidthPx ? {maxWidth: signUpMaxWidthPx} : undefined}>
              <SignUpButton text={t('profile.info.signup_to_see', signupMessage)} />
            </div>
          )}
        </Col>
      </div>
      {/*<LikesDisplay*/}
      {/*  likesGiven={likesGiven}*/}
      {/*  likesReceived={likesReceived}*/}
      {/*  ships={ships}*/}
      {/*  refreshShips={refreshShips}*/}
      {/*  profileProfile={profile}*/}
      {/*/>*/}
    </>
  )
}
