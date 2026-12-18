import {ReactNode, useRef} from 'react'
import {useBlockWall, useBlockWallText} from 'web/components/profile/profile-block-wall'
import {ProfileInfo, ProfileInfoSkeleton} from 'web/components/profile/profile-info'
import {useAdminOrMod} from 'web/hooks/use-admin'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {useHideOnScrollWithin} from 'web/hooks/use-hide-bottom-nav-on-scroll'
import {useT} from 'web/lib/locale'
import {DisplayUser} from 'web/lib/supabase/users'
import {cn} from 'web/lib/util/cn'

/**
 * The other person's profile, beside a 1-on-1 conversation on wide screens.
 *
 * Mounted only when it is actually shown (see `PrivateChat`), so a phone never pays for the profile
 * requests. Mirrors the profile page's walls: mods see banned and disabled profiles, everyone else
 * gets a one-line placeholder instead. A block in either direction gets the page's line too
 * (`blockWallFor`); the way back from one's own block is in the conversation's menu, beside it.
 */
export function ChatProfilePanel(props: {
  // undefined when the account is gone and the store has nothing to name.
  member: DisplayUser | undefined
  // The chat's member batch is still in flight, so an absent member means nothing yet.
  loading?: boolean
  className?: string
}) {
  const {member, loading, className} = props
  const t = useT()
  const isMod = useAdminOrMod()

  const username = member?.username
  const bannedWall = !!member?.isBannedFromPosting && !isMod
  const blockWall = useBlockWall(member?.id)
  const blockWallText = useBlockWallText()
  // Signed-in read: members-only profiles are the default, and the anonymous lookup redacts them.
  const {data, error, refresh} = useAPIGetter(
    'get-profile',
    username && !bannedWall && !blockWall ? {username} : undefined,
  )

  const placeholder = (text: string) => (
    <PanelShell className={className}>
      <div className="bg-surface border border-line rounded-card p-8 text-center m-4">
        <p className="text-fg-subtle text-small">{text}</p>
      </div>
    </PanelShell>
  )

  if (loading) {
    return (
      <PanelShell className={className}>
        <ProfileInfoSkeleton />
      </PanelShell>
    )
  }
  if (!username) {
    return placeholder(
      t('messages.profile_panel.unavailable', 'This profile is no longer available.'),
    )
  }
  if (bannedWall) {
    return placeholder(t('userpage.accountSuspended', 'This account has been suspended.'))
  }
  if (blockWall) {
    return placeholder(blockWallText(blockWall, member?.name ?? username))
  }
  if (error) {
    return placeholder(
      t('messages.profile_panel.unavailable', 'This profile is no longer available.'),
    )
  }
  if (!data) {
    return (
      <PanelShell className={className}>
        <ProfileInfoSkeleton />
      </PanelShell>
    )
  }

  const {user, profile} = data
  if (!user || !profile || user.userDeleted) {
    return placeholder(
      t('messages.profile_panel.unavailable', 'This profile is no longer available.'),
    )
  }
  if (profile.disabled && !isMod) {
    return placeholder(t('userpage.profileDisabled', 'This member has paused their profile.'))
  }

  return (
    <PanelShell className={className}>
      <ProfileInfo
        key={profile.user_id}
        profile={{...profile, user}}
        user={user}
        refreshProfile={refresh}
        embedded
      />
    </PanelShell>
  )
}

// Scrolls on its own so reading the profile never moves the conversation beside it.
// Its profile top bar slides away while scrolling down, as it does on the profile page, so the bar
// doesn't sit over the top of the Details rail.
// Page structure, not a card: a straight hairline on its left divides it from the chat, the whole
// height of the page area, and nothing rounds it (docs/ui-guidelines.md, radius roles).
function PanelShell(props: {className?: string; children: ReactNode}) {
  const ref = useRef<HTMLDivElement>(null)
  useHideOnScrollWithin(ref)
  return (
    <div
      ref={ref}
      // `scrollbar-subtle`: the same slim bar as the conversation beside it, rather than the browser's
      // wide one next to it.
      className={cn(
        'scrollbar-subtle min-w-0 overflow-y-auto border-l border-line',
        props.className,
      )}
      data-testid="chat-profile-panel"
    >
      {props.children}
    </div>
  )
}
