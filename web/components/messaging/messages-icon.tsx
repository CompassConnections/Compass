import {PrivateMessageChannel} from 'common/supabase/private-messages'
import {PrivateUser} from 'common/user'
import {getNotificationDestinationsForUser} from 'common/user-notification-preferences'
import {filterDefined} from 'common/util/array'
import {keyBy, uniq} from 'lodash'
import {createContext, ReactNode, useContext} from 'react'
import {BiEnvelope, BiSolidEnvelope} from 'react-icons/bi'
import {Row} from 'web/components/layout/row'
import {useApiSubscription} from 'web/hooks/use-api-subscription'
import {useUnseenPrivateMessageChannels} from 'web/hooks/use-private-messages'
import {useUnseenCountTitle} from 'web/hooks/use-unseen-count-title'
import {isBlocked, usePrivateUser} from 'web/hooks/use-user'
import {useUsersInStore} from 'web/hooks/use-user-supabase'
import {inboxRowUserIds, inboxView} from 'web/lib/inbox-views'
import {MAX_DISPLAY_USERS} from 'web/lib/supabase/users'
import {cn} from 'web/lib/util/cn'

// Shared unseen-channels state so the desktop sidebar icon and the mobile
// bottom-nav icon (both mounted at once) consume a single fetch instead of each
// running their own `useUnseenPrivateMessageChannels`.
const UnseenMessageChannelsContext = createContext<PrivateMessageChannel[]>([])

export function UnseenMessageChannelsProvider(props: {children: ReactNode}) {
  const {children} = props
  const privateUser = usePrivateUser()
  // The hook is always called (no conditional hooks); `enabled` gates the fetch
  // so signed-out users don't hit the authed endpoint.
  const {
    unseenChannels: allUnseenChannels,
    memberIdsByChannelId,
    leftMemberIdsByChannelId,
    refresh,
  } = useUnseenPrivateMessageChannels(!!privateUser)

  // Only the conversations of the inbox's default list count: the badge stays until each of them is
  // opened, so it must not count one the member cannot see there — an unread message from someone
  // they blocked, who was banned since or whose account is gone sits in a side list of the inbox
  // menu, and would keep the badge lit for good. The same rule as the messages page (`inboxView`).
  // Who is banned takes fetching the members, of the unread conversations only; until they are in, a
  // conversation counts.
  const rowUserIds = (channel: PrivateMessageChannel) =>
    inboxRowUserIds(
      memberIdsByChannelId[channel.channel_id],
      leftMemberIdsByChannelId[channel.channel_id],
    )
  const unseenUsers = useUsersInStore(
    uniq(allUnseenChannels.flatMap(rowUserIds)),
    'unseen-message-channels',
    MAX_DISPLAY_USERS,
  )
  const unseenUsersById = keyBy(unseenUsers ?? [], 'id')
  const unseenChannels = allUnseenChannels.filter((channel) => {
    const userIds = rowUserIds(channel)
    return (
      inboxView({
        userIds,
        otherUsers: unseenUsers
          ? filterDefined(userIds.map((id) => unseenUsersById[id]))
          : undefined,
        isBlockedUser: (userId) => isBlocked(privateUser, userId),
        // An unread conversation the other member closed stays in the default list until it is
        // read, and the ones the member closed are not asked for (docs/closed-conversations.md).
        closed: false,
      }) === 'all'
    )
  })

  // Refetch as soon as a message arrives (the hook otherwise only refreshes on navigation), so the
  // badge and the tab title update while the user sits on a page — or in a background tab.
  useApiSubscription({
    topics: ['private-user-messages/' + privateUser?.id],
    onBroadcast: () => refresh(),
    onReconnect: () => refresh(),
    enabled: !!privateUser,
  })

  const {sendToBrowser} = privateUser
    ? getNotificationDestinationsForUser(privateUser, 'new_message')
    : {sendToBrowser: false}
  useUnseenCountTitle(sendToBrowser ? unseenChannels.length : 0)

  return (
    <UnseenMessageChannelsContext.Provider value={unseenChannels}>
      {children}
    </UnseenMessageChannelsContext.Provider>
  )
}

export function UnseenMessagesBubble(props: {className?: string}) {
  const {className} = props
  const privateUser = usePrivateUser()

  if (!privateUser) {
    return null
  }
  return <InternalUnseenMessagesBubble className={className} privateUser={privateUser} />
}

export function PrivateMessagesIcon(props: {
  className?: string
  bubbleClassName?: string
  solid?: boolean
}) {
  const {solid, className, bubbleClassName} = props
  const privateUser = usePrivateUser()
  const Icon = solid ? BiSolidEnvelope : BiEnvelope
  // Margin utilities (`mx-auto`, `my-1`, ...) belong on the wrapper, everything else (size, color)
  // stays on the icon. Otherwise the wrapper stretches to the full width of its parent — e.g. the
  // bottom-nav item — and the badge anchors to that far edge instead of the envelope's corner.
  const classes = (className ?? '').split(/\s+/).filter(Boolean)
  const isMargin = (c: string) => /^-?m[xytrbl]?-/.test(c)
  return (
    // Sized to the icon itself so the count badge can anchor to its top-right corner instead of
    // being centered on top of the envelope.
    <Row className={cn('relative w-fit shrink-0', classes.filter(isMargin))}>
      <Icon className={cn(classes.filter((c) => !isMargin(c)))} />
      {privateUser && (
        <InternalUnseenMessagesBubble
          className={cn('absolute -right-1.5 -top-1.5', bubbleClassName)}
          privateUser={privateUser}
        />
      )}
    </Row>
  )
}

function InternalUnseenMessagesBubble(props: {privateUser: PrivateUser; className?: string}) {
  const {privateUser, className} = props

  const unseenChannels = useContext(UnseenMessageChannelsContext)

  const {sendToBrowser} = getNotificationDestinationsForUser(privateUser, 'new_message')

  // Shown on the messages page too: the count is the unread conversations, which opening the inbox
  // does not read. It goes down as each one is opened.
  if (unseenChannels.length === 0 || !sendToBrowser) return null

  return (
    <div
      className={cn(
        'text-fg-inverse bg-accent pointer-events-none flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-caption font-semibold leading-none',
        className,
      )}
    >
      {unseenChannels.length > 9 ? '9+' : unseenChannels.length}
    </div>
  )
}
