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
import {isWaitingForAnswer} from 'web/lib/closed-conversations'
import {inboxRowUserIds, inboxView} from 'web/lib/inbox-views'
import {useT} from 'web/lib/locale'
import {MAX_DISPLAY_USERS} from 'web/lib/supabase/users'
import {cn} from 'web/lib/util/cn'

// Shared unseen-channels state so the desktop sidebar icon and the mobile
// bottom-nav icon (both mounted at once) consume a single fetch instead of each
// running their own `useUnseenPrivateMessageChannels`.
// With it, how many first messages are waiting for the member's answer (docs/waiting-answers.md).
const UnseenMessageChannelsContext = createContext<{
  unseenChannels: PrivateMessageChannel[]
  waitingCount: number
}>({unseenChannels: [], waitingCount: 0})

export function UnseenMessageChannelsProvider(props: {children: ReactNode}) {
  const {children} = props
  const privateUser = usePrivateUser()
  // The hook is always called (no conditional hooks); `enabled` gates the fetch
  // so signed-out users don't hit the authed endpoint.
  const {
    channels,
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
  // First messages the member has not answered, read or not (docs/waiting-answers.md). Narrowed
  // first by what the channel list says alone, so that members are fetched for these few only.
  const waitingCandidates = channels.filter(
    (channel) =>
      !!privateUser &&
      isWaitingForAnswer({
        channel,
        memberIds: memberIdsByChannelId[channel.channel_id] ?? [],
        leftMemberIds: leftMemberIdsByChannelId[channel.channel_id] ?? [],
        myId: privateUser.id,
        inMainList: true,
      }),
  )
  const unseenUsers = useUsersInStore(
    uniq([...allUnseenChannels, ...waitingCandidates].flatMap(rowUserIds)),
    'unseen-message-channels',
    MAX_DISPLAY_USERS,
  )
  const unseenUsersById = keyBy(unseenUsers ?? [], 'id')
  const inMainList = (channel: PrivateMessageChannel) => {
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
  }
  const unseenChannels = allUnseenChannels.filter(inMainList)
  // A muted conversation does not light the icon, for a wait as for an unread message. It is still
  // listed under "Waiting for your answer" in the inbox.
  const waitingCount = waitingCandidates.filter(
    (channel) => inMainList(channel) && new Date(channel.notify_after_time) <= new Date(),
  ).length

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
    <UnseenMessageChannelsContext.Provider value={{unseenChannels, waitingCount}}>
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
          // Out to the side more than up: on the phone's bar the icon is 8px under the bar's
          // hairline, and a mark 6px above it sat almost on that line.
          className={cn('absolute -right-2 -top-1', bubbleClassName)}
          privateUser={privateUser}
        />
      )}
    </Row>
  )
}

function InternalUnseenMessagesBubble(props: {privateUser: PrivateUser; className?: string}) {
  const {privateUser, className} = props

  const {unseenChannels, waitingCount} = useContext(UnseenMessageChannelsContext)
  const t = useT()

  const {sendToBrowser} = getNotificationDestinationsForUser(privateUser, 'new_message')

  if (!sendToBrowser) return null

  // Nothing unread, and a first message still without an answer (docs/waiting-answers.md): a ring
  // where the count sits. Quieter than the count, and no number: it says that reading was not
  // answering, and goes out with a reply or a "Not for me". The count wins when there is one.
  if (unseenChannels.length === 0 && waitingCount > 0) {
    return (
      <div
        className={cn(
          // `accent-fg`, not `accent`: the stroke is the whole mark, and gold on the phone's white
          // navigation bar is 2.2:1. This one is brown there (about 6:1) and stays gold in the navy
          // sidebar and in the dark theme. At the count's own offsets, which keep a hollow mark
          // clear of the envelope's corner.
          'border-accent-fg pointer-events-none size-2.5 rounded-full border-2',
          className,
        )}
        data-testid="messages-waiting-mark"
      >
        <span className="sr-only">
          {t('messages.waiting.mark', 'A first message is waiting for your answer')}
        </span>
      </div>
    )
  }

  // Shown on the messages page too: the count is the unread conversations, which opening the inbox
  // does not read. It goes down as each one is opened.
  if (unseenChannels.length === 0) return null

  return (
    <div
      className={cn(
        // `fg-on-accent`: the digit was white, which is 2.2:1 on gold. Navy is 8.8:1.
        'text-fg-on-accent bg-accent pointer-events-none flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-caption font-semibold leading-none',
        className,
      )}
    >
      {unseenChannels.length > 9 ? '9+' : unseenChannels.length}
    </div>
  )
}
