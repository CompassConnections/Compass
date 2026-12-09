import {
  ArrowDownTrayIcon,
  BookmarkIcon,
  EllipsisHorizontalIcon,
  EyeIcon,
  FlagIcon,
  IdentificationIcon,
  LinkIcon,
  PencilIcon,
  ShareIcon,
} from '@heroicons/react/24/outline'
import {Profile} from 'common/profiles/profile'
import {getShareProfileText, getShareProfileTitle} from 'common/socials'
import {User} from 'common/user'
import {buildArray} from 'common/util/array'
import Router from 'next/router'
import React, {useState} from 'react'
import toast from 'react-hot-toast'
import {buttonClass} from 'web/components/buttons/button'
import {MoreOptionsUserButton} from 'web/components/buttons/more-options-user-button'
import DropdownMenu from 'web/components/comments/dropdown-menu'
import {Row} from 'web/components/layout/row'
import {SendMessageButton} from 'web/components/messaging/send-message-button'
import {ProfileCardModal, ViewProfileCardButton} from 'web/components/photos-modal'
import {AUDIENCE_ICONS} from 'web/components/profile/audience-chip'
import {ExportProfileModal} from 'web/components/profile/export-profile-modal'
import {
  useViewAsControl,
  useViewAsNames,
  VIEW_AS_AUDIENCES,
} from 'web/components/profile/profile-access'
import {StarButton, useStarProfile} from 'web/components/widgets/star-button'
import {Tooltip} from 'web/components/widgets/tooltip'
import {useAdmin} from 'web/hooks/use-admin'
import {useCanNativeShare} from 'web/hooks/use-native-share'
import {useUser} from 'web/hooks/use-user'
import {useT} from 'web/lib/locale'
import {track} from 'web/lib/service/analytics'
import {cn} from 'web/lib/util/cn'
import {copyToClipboard} from 'web/lib/util/copy'
import {nativeShare} from 'web/lib/util/share'

import {ShareProfileButton, useProfileShareUrl} from '../widgets/share-profile-button'

export function ProfileHeaderActions(props: {
  user: User
  profile: Profile
  starredUserIds: string[]
  refreshStars: () => Promise<void>
  showMessageButton: boolean
  refreshProfile: () => void
  isHiddenFromMe: boolean | undefined
  /** False for a members-only profile read by someone who is not signed in. */
  isProfileVisible?: boolean
  /**
   * In the panel beside a conversation. Opening the full profile is the one action there (ProfileInfo
   * puts it on the left of the bar), so Card, Share and Save fold into the "…" menu with Block and
   * report.
   */
  embedded?: boolean
}) {
  const {
    user,
    profile,
    starredUserIds,
    refreshStars,
    showMessageButton,
    isProfileVisible = true,
    embedded,
  } = props
  const currentUser = useUser()
  const isAdmin = useAdmin()
  const isCurrentUser = currentUser?.id === user.id
  const t = useT()
  const viewAsControl = useViewAsControl()
  const viewAsNames = useViewAsNames()
  const [exportOpen, setExportOpen] = useState(false)

  let tooltipText = undefined
  if (!profile.allow_direct_messaging) {
    tooltipText = t(
      'profile.header.tooltip.direct_messaging_off',
      '{name} turned off direct messaging',
      {
        name: user.name,
      },
    )
  }
  if (!profile.allow_direct_messaging && profile.allow_interest_indicating) {
    tooltipText =
      tooltipText +
      t(
        'profile.header.tooltip.can_express_interest',
        ', but you can still express interest at the end of the profile',
      )
  }
  // Admins can still message them (the API lets staff through), so say so rather than leaving a
  // tooltip that reads like the button is dead.
  if (!profile.allow_direct_messaging && isAdmin) {
    tooltipText =
      tooltipText +
      t('profile.header.tooltip.admin_can_still_message', ', but you can message them as an admin')
  }

  if (currentUser && isCurrentUser) {
    return (
      <Row className={'items-center gap-2'}>
        <ViewProfileCardButton user={user} profile={profile} />
        <ShareProfileButton className="sm:flex" username={user.username} />
        <Tooltip text={t('more_options_user.edit_profile', 'Edit profile')} noTap>
          <button
            data-testid="profile-edit"
            onClick={() => {
              track('editprofile', {userId: user.id})
              Router.push('profile')
            }}
            // Same shape as Card and Share beside it: the word at every width, the icon joining it
            // from `sm` up. On a phone three short words fit where three icons plus three words do
            // not, and the words are the unambiguous half — a pencil is guessable, a "card" icon is
            // not.
            className={cn(buttonClass('sm', 'quiet'), 'gap-1.5')}
          >
            <PencilIcon className="hidden size-icon-xs sm:block" aria-hidden="true" />
            {t('profile.header.edit', 'Edit')}
          </button>
        </Tooltip>

        <Tooltip
          text={t('more_options_user.profile_options', 'Profile options')}
          noTap
          testId="profile-options"
        >
          <DropdownMenu
            menuWidth={'w-52'}
            icon={
              <button className={cn(buttonClass('sm', 'quiet'), 'px-2')}>
                {/* No colour of its own: it takes the `quiet` button's `text-fg`, like Card, Share
                    and Edit beside it. */}
                <EllipsisHorizontalIcon className="size-icon-sm" aria-hidden="true" />
              </button>
            }
            items={[
              // "View as" (docs/profile-visibility.md): this page as a visitor, a member or someone
              // you approved receives it. Only where the page offers it — the profile page does, an
              // embedded profile does not. Switching the whole profile between public and
              // members-only used to be the first item here; it lives in the profile form now, next
              // to the per-field choices it is the default for.
              ...(viewAsControl
                ? [
                    {
                      name: t('profile.header.menu.view_as', 'View as'),
                      icon: <EyeIcon className="size-icon-sm" aria-hidden />,
                      onClick: () => {},
                      // One item, which opens a second menu with the three audiences.
                      subItems: VIEW_AS_AUDIENCES.map((audience) => {
                        const Icon = AUDIENCE_ICONS[audience]
                        return {
                          name: viewAsNames[audience],
                          icon: <Icon className="size-icon-sm" aria-hidden />,
                          onClick: () => viewAsControl.setViewAs(audience),
                        }
                      }),
                    },
                  ]
                : []),
              // A copy of the profile as a file. It asks what the copy is for first, and offers the
              // share link instead where a link does the job better (docs/profile-export.md).
              {
                name: t('profile.header.menu.export', 'Export profile'),
                icon: <ArrowDownTrayIcon className="size-icon-sm" aria-hidden />,
                onClick: () => setExportOpen(true),
              },
              // Pausing the profile used to be the last item here. It moved to Settings (the row above
              // the Danger Zone) and into the delete-account dialog: next to Share and Edit it was one
              // click from taking yourself out of search by accident. A paused profile says so at
              // the top of its own page, with the button to resume.
            ]}
          />
        </Tooltip>
        <ExportProfileModal open={exportOpen} setOpen={setExportOpen} />
      </Row>
    )
  }

  if (embedded) {
    return (
      <EmbeddedProfileMenu
        user={user}
        profile={profile}
        isStarred={starredUserIds.includes(user.id)}
        refreshStars={refreshStars}
        isProfileVisible={isProfileVisible}
      />
    )
  }

  return (
    <Row className="items-center gap-2">
      {/* The card is the profile in miniature — photo, place, tagline — so it is gated by the same
          rule as the page it sits on. Sharing a link is not: a link reveals nothing the recipient
          isn't separately entitled to. */}
      {isProfileVisible && <ViewProfileCardButton user={user} profile={profile} />}
      <ShareProfileButton className="sm:flex" username={user.username} />
      {currentUser && (
        <StarButton
          targetProfile={profile}
          isStarred={starredUserIds.includes(user.id)}
          refresh={refreshStars}
          // One icon size across the bar: it was `size-icon-lg`, a step above everything beside it.
          size="size-icon-sm"
        />
      )}
      {/* Always shown to a signed-in reader (Martin, 2026-12-09). It used to be left out for a
          member who is only open to people in their space, read from outside it (docs/spaces.md
          §6). The composer it opens now says so in the editor's place, as it does for a member who
          takes first messages from verified members only (§5.3). */}
      {currentUser && showMessageButton && (
        <SendMessageButton
          toUser={user}
          profile={profile}
          tooltipText={tooltipText}
          disabled={!profile.allow_direct_messaging && !isAdmin}
          size="size-icon-sm"
        />
      )}
      <MoreOptionsUserButton user={user} profile={profile} />
    </Row>
  )
}

/**
 * The panel's one "…": the profile card, sharing, saving, and Block or report (the same modal as the
 * profile page's "…"). The card stays gated like the page's Card button: it is the profile in
 * miniature.
 */
function EmbeddedProfileMenu(props: {
  user: User
  profile: Profile
  isStarred: boolean
  refreshStars: () => Promise<void>
  isProfileVisible: boolean
}) {
  const {user, profile, refreshStars, isProfileVisible} = props
  const currentUser = useUser()
  const t = useT()
  const [cardOpen, setCardOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const {isStarred, star} = useStarProfile(profile, props.isStarred, refreshStars)
  const shareUrl = useProfileShareUrl(user.username)
  // Where the OS has a share sheet, the item opens it; elsewhere a share is the link on the
  // clipboard, and the item says so.
  const canShare = useCanNativeShare()

  const items = buildArray(
    isProfileVisible && {
      name: t('profile.header.menu.view_card', 'View profile card'),
      icon: <IdentificationIcon className="size-icon-sm" aria-hidden />,
      onClick: () => setCardOpen(true),
    },
    {
      name: canShare
        ? t('profile.header.menu.share', 'Share profile')
        : t('profile.header.menu.copy_link', 'Copy profile link'),
      icon: canShare ? (
        <ShareIcon className="size-icon-sm" aria-hidden />
      ) : (
        <LinkIcon className="size-icon-sm" aria-hidden />
      ),
      onClick: async () => {
        track('shareprofile', {username: user.username, method: canShare ? 'native' : 'copy'})
        if (canShare) {
          // Someone else's profile: this menu is the panel beside a chat, and one's own profile
          // never reaches it (`ProfileHeaderActions` returns before `embedded`).
          await nativeShare({
            title: getShareProfileTitle(t),
            text: getShareProfileText(t),
            url: shareUrl,
          })
        } else {
          copyToClipboard(shareUrl)
          toast.success(t('copy_link_button.link_copied', 'Link copied!'))
        }
      },
    },
    currentUser && {
      name: isStarred
        ? t('star_button.unsave', 'Unsave profile')
        : t('star_button.save', 'Save profile'),
      icon: <BookmarkIcon className={cn('size-icon-sm', isStarred && 'fill-accent')} aria-hidden />,
      onClick: star,
    },
    currentUser && {
      name: t('profile.header.menu.block_report', 'Block or report'),
      icon: <FlagIcon className="size-icon-sm" aria-hidden />,
      onClick: () => setMoreOpen(true),
    },
  )

  return (
    <>
      {/* No tooltip: it opened under the menu it names. The trigger's own label is "Open options". */}
      <DropdownMenu
        menuWidth={'w-56'}
        closeOnClick
        testId="chat-profile-panel-menu"
        // Round, so the keyboard focus ring follows the pill it surrounds.
        buttonClass="rounded-control"
        icon={
          // A span, not a button: the menu's own trigger is already the button.
          <span className={cn(buttonClass('sm', 'quiet'), 'px-2')}>
            <EllipsisHorizontalIcon className="size-icon-sm" aria-hidden="true" />
          </span>
        }
        items={items}
      />
      <ProfileCardModal user={user} profile={profile} open={cardOpen} setOpen={setCardOpen} />
      {currentUser && (
        <MoreOptionsUserButton
          user={user}
          profile={profile}
          open={moreOpen}
          setOpen={setMoreOpen}
        />
      )}
    </>
  )
}
