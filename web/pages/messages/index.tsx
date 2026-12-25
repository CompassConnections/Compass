import {
  ArchiveBoxIcon,
  EllipsisVerticalIcon,
  NoSymbolIcon,
  UserMinusIcon,
  XMarkIcon,
} from '@heroicons/react/24/solid'
import {ChatMessage} from 'common/chat-message'
import {isDeclineOfferedFor} from 'common/closed-conversations'
import {isAdminUserId} from 'common/envs/constants'
import {PrivateMessageChannel} from 'common/supabase/private-messages'
import {User} from 'common/user'
import {filterDefined} from 'common/util/array'
import {parseJsonContentToText} from 'common/util/parse'
import {DECLINE_QUERY_PARAM} from 'common/waiting-answers'
import {forEach, keyBy, uniq} from 'lodash'
import Link from 'next/link'
import {useEffect, useRef, useState} from 'react'
import {FaUserSlash} from 'react-icons/fa'
import {buttonClass} from 'web/components/buttons/button'
import DropdownMenu from 'web/components/comments/dropdown-menu'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {EmailVerificationPrompt} from 'web/components/messaging/email-verification-prompt'
import {useInboxRowMenu} from 'web/components/messaging/inbox-row-menu'
import {InboxSkeleton} from 'web/components/messaging/message-skeletons'
import NewMessageButton from 'web/components/messaging/new-message-button'
import {MultipleOrSingleAvatars} from 'web/components/multiple-or-single-avatars'
import {PageBase} from 'web/components/page-base'
import {SafetyLink} from 'web/components/safety-note'
import {SEO} from 'web/components/SEO'
import {Avatar} from 'web/components/widgets/avatar'
import {DateTimeTooltip} from 'web/components/widgets/datetime-tooltip'
import {itemTitle, screenTitle} from 'web/components/widgets/headings'
import {Input} from 'web/components/widgets/input'
import {PressMenu} from 'web/components/widgets/press-menu'
import {AdminBadge} from 'web/components/widgets/user-link'
import {useFirebaseUser} from 'web/hooks/use-firebase-user'
import {useHoldMenu} from 'web/hooks/use-hold-menu'
import {useIsClient} from 'web/hooks/use-is-client'
import {useLastPrivateMessages} from 'web/hooks/use-last-private-messages'
import {usePersistentInMemoryState} from 'web/hooks/use-persistent-in-memory-state'
import {
  useSortedPrivateMessageMemberships,
  useUnseenPrivateMessageChannels,
} from 'web/hooks/use-private-messages'
import {useRedirectIfSignedOut} from 'web/hooks/use-redirect-if-signed-out'
import {useTypingByChannel} from 'web/hooks/use-typing-by-channel'
import {isBlocked, usePrivateUser, useUser} from 'web/hooks/use-user'
import {useUsersInStore} from 'web/hooks/use-user-supabase'
import {isUnread} from 'web/lib/channel-seen-times'
import {closedBy, isClosedInboxRow, isWaitingForAnswer} from 'web/lib/closed-conversations'
import {pushWithSlide, useSlideOnHistoryChange} from 'web/lib/conversation-slide'
import {inboxRowUserIds, InboxView, inboxView} from 'web/lib/inbox-views'
import {useLocale, useT} from 'web/lib/locale'
import {DisplayUser, MAX_DISPLAY_USERS} from 'web/lib/supabase/users'
import {cn} from 'web/lib/util/cn'
import {shortTimestamp} from 'web/lib/util/time'

export default function MessagesPage() {
  useRedirectIfSignedOut()
  useSlideOnHistoryChange()

  const currentUser = useUser()
  const firebaseUser = useFirebaseUser()
  const t = useT()
  return (
    <PageBase trackPageView={'messages page'} className={'py-2 px-2 xl:px-6! lg:mt-0!'}>
      <SEO
        title={t('messages.title', 'Messages')}
        description={t('messages.seo.description', 'Your Messages')}
        url={`/messages`}
      />
      {/* The account is not known yet: the outline of the page, which was blank until then. Not for
          a visitor (`null`), who is on the way to the sign-in page. */}
      {currentUser === undefined && (
        <Col className={INBOX_COLUMN}>
          <Row className={INBOX_TITLE_ROW}>
            <h1 className={cn(screenTitle)}>{t('messages.title', 'Messages')}</h1>
            {/* The height the "New message" button gives the row, so the title does not move when
                the button arrives. */}
            <div className="h-11" aria-hidden />
          </Row>
          <InboxSkeleton />
        </Col>
      )}
      {currentUser &&
        firebaseUser &&
        (firebaseUser?.emailVerified ? (
          <MessagesContent currentUser={currentUser} />
        ) : (
          <EmailVerificationPrompt t={t} />
        ))}
    </PageBase>
  )
}

// The reading column of the inbox and the row of its title, shared with the outline drawn before
// the account is known, so the title stands in one place from the first paint.
const INBOX_COLUMN = 'mx-auto w-full max-w-3xl'
const INBOX_TITLE_ROW = 'justify-between items-center mb-4'

type MessagesView = InboxView

export function MessagesContent(props: {currentUser: User}) {
  const {currentUser} = props
  const t = useT()
  const viewLabels: Record<Exclude<MessagesView, 'all'>, string> = {
    closed: t('messages.menu.closed', 'Closed conversations'),
    banned: t('messages.menu.banned_users', 'Banned users'),
    blocked: t('messages.menu.blocked_users', 'Blocked users'),
    deleted: t('messages.menu.deleted_users', 'Deleted accounts'),
  }
  const {
    channels,
    memberIdsByChannelId,
    leftMemberIdsByChannelId,
    refresh: refreshMemberships,
  } = useSortedPrivateMessageMemberships(currentUser.id)
  const {lastSeenChatTimeByChannelId, refresh: refreshUnseen} = useUnseenPrivateMessageChannels()
  // A row's menu changed its channel (muted, closed, left, reopened): the list drawn here and the
  // one behind the badge on the messages icon are both fetched, so both are asked again.
  const refreshChannels = () => Promise.all([refreshMemberships(), refreshUnseen()])
  const lastMessages = useLastPrivateMessages(currentUser.id)
  // Who is typing to this member, in any conversation: the row shows it in place of its preview.
  const {typingByChannel, stopTyping} = useTypingByChannel(currentUser.id)
  // Their message arrived: they are done typing it, and the row goes back to its preview, now that
  // message. Only for the conversations whose last message changed, so that someone else's message
  // does not put away the line of a person still typing.
  const lastMessageIds = useRef<Record<string, number>>({})
  useEffect(() => {
    forEach(lastMessages, (message, channelId) => {
      if (lastMessageIds.current[channelId] === message.id) return
      lastMessageIds.current[channelId] = message.id
      stopTyping(Number(channelId), message.userId)
    })
  }, [lastMessages])
  const [query, setQuery] = useState('')
  // Which list is showing: the default one, or one of the three side lists that replace it. Banned
  // (Compass's call about someone), blocked (your call) and deleted (theirs) are kept apart rather
  // than merged into one "hidden" list, since you can undo one and not the others. In-memory so
  // opening a thread from a side list and coming back lands on the same list you left.
  const [view, setView] = usePersistentInMemoryState<MessagesView>('all', 'messages-view')
  const privateUser = usePrivateUser()

  // One batched fetch for every avatar on the page. get-channel-memberships already told us who is in
  // each channel, so letting each row fetch its own members would be one round-trip per chat.
  const allMemberIds = uniq(
    (channels ?? []).flatMap((c) => [
      ...(memberIdsByChannelId?.[c.channel_id] ?? []),
      ...(leftMemberIdsByChannelId?.[c.channel_id] ?? []),
    ]),
  )
  const allUsers = useUsersInStore(allMemberIds, 'messages-page', MAX_DISPLAY_USERS)
  const usersById = keyBy(allUsers ?? [], 'id')

  // The rows are drawn once the people in them are known. Until then the outline stays: rows with
  // a face and no name were a second, different outline between the first one and the list.
  // `allUsers` is only undefined before the first batch on this device (it is kept in the browser).
  const listReady = channels !== undefined && (allUsers !== undefined || allMemberIds.length === 0)

  const rows = (listReady ? channels : undefined)?.map((channel) => {
    // Who the row names: the people still here, or failing that the ones who left (`inboxRowUserIds`).
    const userIds = inboxRowUserIds(
      memberIdsByChannelId?.[channel.channel_id],
      leftMemberIdsByChannelId?.[channel.channel_id],
    )
    // undefined while the batch is still loading, so the row keeps its placeholder avatar
    // instead of flashing "Deleted user".
    const otherUsers = allUsers ? filterDefined(userIds.map((id) => usersById[id])) : undefined
    // Which list the row is in is decided in `inboxView` (web/lib/inbox-views.ts), with the reasons
    // for each: the unread badge on the messages icon uses the same rule, so that it counts the
    // conversations of the default list and no others.
    const closedRow = isClosedInboxRow({
      closed: closedBy({
        memberIds: memberIdsByChannelId?.[channel.channel_id] ?? [],
        leftMemberIds: leftMemberIdsByChannelId?.[channel.channel_id] ?? [],
        myStatus: channel.status,
      }),
      lastOtherMessageTime: channel.last_updated_time,
      lastSeenTime: lastSeenChatTimeByChannelId[channel.channel_id],
    })
    const rowView = inboxView({
      userIds,
      otherUsers,
      isBlockedUser: (userId) => isBlocked(privateUser, userId),
      closed: closedRow,
    })
    // A first message the member has not answered, read or not (docs/waiting-answers.md): the row
    // goes under "Waiting for your answer". Their own message being the last one says they have
    // answered before the channel list, which is fetched once, says so.
    const waiting = isWaitingForAnswer({
      channel,
      memberIds: memberIdsByChannelId?.[channel.channel_id] ?? [],
      leftMemberIds: leftMemberIdsByChannelId?.[channel.channel_id] ?? [],
      myId: currentUser.id,
      wroteSince: lastMessages[channel.channel_id]?.userId === currentUser.id,
      inMainList: rowView === 'all',
    })
    return {channel, userIds, otherUsers, rowView, waiting}
  })

  // Closed, banned, blocked and deleted threads are kept out of the default list and only shown
  // through the menu's side views, each of which replaces the list rather than adding to it.
  const listedRows = rows?.filter(({rowView}) => rowView === view)

  // Name and username only — deliberately not message contents, which aren't all loaded here.
  // While the member batch is in flight otherUsers is undefined, so leave every row in place
  // rather than emptying the list and claiming nothing matched.
  const trimmedQuery = query.trim().toLowerCase()
  const filteredRows = !trimmedQuery
    ? listedRows
    : listedRows?.filter(({otherUsers}) =>
        otherUsers === undefined
          ? true
          : otherUsers.some(
              (user) =>
                user.name?.toLowerCase().includes(trimmedQuery) ||
                user.username?.toLowerCase().includes(trimmedQuery),
            ),
      )

  const waitingRows = filteredRows?.filter(({waiting}) => waiting)
  // "Not for me" is not offered under a first message from an admin (`isDeclineOfferedFor`), so the
  // line about it shows only when a row has it.
  const someWaitingRowDeclines = !!waitingRows?.some(({channel}) => canDeclineFromRow(channel))
  const otherRows = filteredRows?.filter(({waiting}) => !waiting)
  const renderRow = (row: NonNullable<typeof rows>[number], waiting: boolean) => (
    <MessageChannelRow
      key={row.channel.channel_id}
      otherUserIds={row.userIds}
      memberIds={memberIdsByChannelId?.[row.channel.channel_id] ?? []}
      leftMemberIds={leftMemberIdsByChannelId?.[row.channel.channel_id] ?? []}
      onChanged={refreshChannels}
      otherUsers={row.otherUsers}
      currentUser={currentUser}
      channel={row.channel}
      lastSeenTime={lastSeenChatTimeByChannelId[row.channel.channel_id]}
      lastMessage={lastMessages[row.channel.channel_id]}
      typingUserIds={typingByChannel[row.channel.channel_id]}
      waiting={waiting}
    />
  )

  // The store-review ask used to live here, on a six-second timer. It almost never fired: this list
  // is somewhere people pass through on the way into a thread, so the tap that followed unmounted the
  // page and cancelled it. It now hangs off leaving a conversation instead — see
  // `useReviewPromptOnConversationExit` in `web/hooks/use-review-prompt.ts`, which still lands the
  // card here, just on the way back out rather than the way in.

  return (
    // One reading column, the width of the notifications page. At the full page width a preview ran
    // to one 200-character line and the time sat a screen away from the name it belongs to.
    <Col className={INBOX_COLUMN}>
      <Row className={INBOX_TITLE_ROW}>
        <h1 className={cn(screenTitle)}>{t('messages.title', 'Messages')}</h1>
        {/* Optical nudge: the heading font draws its capitals below the middle of its line box, so
            box-centred controls read as sitting high next to "Messages". `relative top-1`, not
            `translate-y-1`: a transform makes this row a stacking context, which holds the menu's
            `z-30` inside it, and the search field and the rows of the list (positioned, and later in
            the page) then draw over the open menu. */}
        <Row className="items-center gap-1 relative top-1">
          <NewMessageButton />
          {!!channels?.length && (
            <DropdownMenu
              className={'flex! [&_button]:p-2'}
              menuWidth={'w-56'}
              icon={<EllipsisVerticalIcon className="size-icon" />}
              closeOnClick
              testId="messages-menu"
              selectedItemName={view === 'all' ? undefined : viewLabels[view]}
              items={[
                {
                  icon: <ArchiveBoxIcon className="size-icon" />,
                  name: viewLabels.closed,
                  onClick: () => setView(view === 'closed' ? 'all' : 'closed'),
                },
                {
                  icon: <NoSymbolIcon className="size-icon" />,
                  name: viewLabels.banned,
                  onClick: () => setView(view === 'banned' ? 'all' : 'banned'),
                },
                {
                  icon: <FaUserSlash className="size-icon" />,
                  name: viewLabels.blocked,
                  onClick: () => setView(view === 'blocked' ? 'all' : 'blocked'),
                },
                {
                  icon: <UserMinusIcon className="size-icon" />,
                  name: viewLabels.deleted,
                  onClick: () => setView(view === 'deleted' ? 'all' : 'deleted'),
                },
              ]}
            />
          )}
        </Row>
      </Row>
      {listReady && !!channels?.length && (
        <Row className="mb-4 items-center gap-3 flex-wrap">
          <Input
            value={query}
            placeholder={t('messages.search_placeholder', 'Search by name or username...')}
            className="min-w-0 flex-1 basis-60"
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setQuery(e.target.value)}
            searchIcon
            data-testid="messages-search"
          />
          {view !== 'all' && (
            <Row
              className="items-center gap-1 text-accent-fg pl-3 pr-2 py-1 rounded-full text-small bg-page border border-line"
              data-testid={`messages-${view}-tag`}
            >
              <span>{viewLabels[view]}</span>
              <button
                onClick={() => setView('all')}
                className="hover:text-fg-subtle"
                aria-label={t('messages.close_banned', 'Back to all conversations')}
              >
                <XMarkIcon className="size-icon-xs" />
              </button>
            </Row>
          )}
        </Row>
      )}
      {/* No `overflow-hidden`: the rows bleed past the column by their own padding (see the row). */}
      {/* `group/inbox`: lets the other rows fade while one's press menu is open (`INBOX_STEP_BACK`). */}
      <Col className={'group/inbox w-full'} data-testid="messages-table">
        {/* The outline of the rows while the conversations load. The list was empty until then,
            which read as "no conversations" for a moment. */}
        {!listReady && <InboxSkeleton />}
        {listReady && listedRows?.length === 0 && view === 'all' && (
          <div className="bg-surface border border-line rounded-card p-8 text-center mt-4">
            <p className="text-fg-subtle text-small mb-1">
              {t('messages.empty', 'You have no messages, yet.')}
            </p>
            <p className="text-fg-subtle text-caption">
              {t(
                'messages.empty_hint',
                'Start a conversation with someone who resonates with you.',
              )}
            </p>
            {/* An empty inbox is the one moment in the messages pane where nobody is mid-conversation,
                so the guide can be offered rather than interrupt. */}
            <p className="text-fg-subtle text-caption mt-3">
              <SafetyLink source="messages empty state">
                {t('safety.link.meeting', 'New to meeting people online? Read the safety guide')}
              </SafetyLink>
            </p>
          </div>
        )}
        {view === 'closed' && listedRows?.length === 0 && (
          <div className="bg-surface border border-line rounded-card p-8 text-center mt-4">
            <p className="text-fg-subtle text-small">
              {t('messages.closed_empty', 'No closed conversations.')}
            </p>
          </div>
        )}
        {view === 'banned' && listedRows?.length === 0 && (
          <div className="bg-surface border border-line rounded-card p-8 text-center mt-4">
            <p className="text-fg-subtle text-small">
              {t('messages.banned_empty', 'No conversations with banned users.')}
            </p>
          </div>
        )}
        {view === 'blocked' && listedRows?.length === 0 && (
          <div className="bg-surface border border-line rounded-card p-8 text-center mt-4">
            <p className="text-fg-subtle text-small">
              {t('messages.blocked_empty', "No conversations with people you've blocked.")}
            </p>
          </div>
        )}
        {view === 'deleted' && listedRows?.length === 0 && (
          <div className="bg-surface border border-line rounded-card p-8 text-center mt-4">
            <p className="text-fg-subtle text-small">
              {t('messages.deleted_empty', 'No conversations with deleted accounts.')}
            </p>
          </div>
        )}
        {/* First messages without an answer come first, under their own heading, and stay there
            once read: reading is not answering (docs/waiting-answers.md). Each carries the two ways
            out that the conversation offers. The heading says what the rows are, so a row says
            nothing more about itself. */}
        {!!waitingRows?.length && (
          <section aria-labelledby="messages-waiting-title" data-testid="messages-waiting">
            <h2 id="messages-waiting-title" className={cn(itemTitle, INBOX_STEP_BACK)}>
              {t('messages.waiting.title', 'Waiting for your answer')}
            </h2>
            {someWaitingRowDeclines && (
              <p className={cn('text-fg-muted text-small mt-1', INBOX_STEP_BACK)}>
                {t(
                  'messages.waiting.hint',
                  'A short "no" is a fine answer. "Not for me" opens one you can edit.',
                )}
              </p>
            )}
            <Col className="mt-2">{waitingRows.map((row) => renderRow(row, true))}</Col>
          </section>
        )}
        {!!waitingRows?.length && !!otherRows?.length && (
          <h2 className={cn(itemTitle, 'mt-8 mb-2', INBOX_STEP_BACK)}>
            {t('messages.waiting.others', 'Other conversations')}
          </h2>
        )}
        {otherRows?.map((row) => renderRow(row, false))}
        {filteredRows?.length === 0 && !!listedRows?.length && (
          <div className="bg-surface border border-line rounded-card p-8 text-center mt-4">
            <p className="text-fg-subtle text-small">
              {t('messages.search_empty', 'No conversation matches your search.')}
            </p>
          </div>
        )}
      </Col>
    </Col>
  )
}

/**
 * While one row's press menu is open, the rest of the inbox steps back: the other rows and the
 * headings between them fade to 40% and the held row stays as it is, as the other cards do on the
 * people grid (`ProfilePreview`) and the other messages in a conversation (`THREAD_STEP_BACK`). Keyed
 * on the held row's `data-press-open` inside the list's `group/inbox`. The fade eases over
 * `--duration-fast`, and with reduced motion it switches without easing.
 */
/**
 * Whether a waiting row offers "Not for me" beside "Reply": not under a first message from an admin
 * (`isDeclineOfferedFor`), as on the conversation page.
 */
const canDeclineFromRow = (channel: PrivateMessageChannel) =>
  !!channel.first_message_user_id && isDeclineOfferedFor(channel.first_message_user_id)

const INBOX_STEP_BACK = cn(
  'motion-safe:transition-opacity motion-safe:duration-(--duration-fast)',
  'group-has-[[data-press-open]]/inbox:opacity-40',
)

export const MessageChannelRow = (props: {
  otherUserIds: string[]
  /** Other members still in the channel, and the ones whose status is 'left'. */
  memberIds: string[]
  leftMemberIds: string[]
  // Fetched once for the whole page by MessagesContent; undefined while that batch is in flight.
  otherUsers: DisplayUser[] | undefined
  currentUser: User
  channel: PrivateMessageChannel
  lastSeenTime: Date | undefined
  lastMessage?: ChatMessage
  /** The members with a message on its way right now (`useTypingByChannel`). */
  typingUserIds?: string[]
  /**
   * A first message without an answer: the row offers Reply and "Not for me" (docs/waiting-answers.md).
   * Reply alone when an admin wrote it (`canDeclineFromRow`).
   */
  waiting?: boolean
  /** The row's menu changed the channel (muted, closed, left, reopened): fetch the lists again. */
  onChanged?: () => void | Promise<unknown>
}) => {
  const {
    otherUserIds,
    memberIds,
    leftMemberIds,
    onChanged,
    otherUsers,
    lastSeenTime,
    currentUser,
    channel,
    lastMessage,
    typingUserIds = [],
    waiting,
  } = props
  const channelId = channel.channel_id
  // Unread when someone else wrote after the member last opened the conversation, the rule of the
  // badge on the messages icon (`isUnread`). From the last message when it is theirs, which follows
  // the socket, and else from the channel list, which says when they last wrote. The member's own
  // message does not make a row unread, and a conversation never opened is unread from the start.
  const lastOtherMessageTime = Math.max(
    lastMessage && lastMessage.userId !== currentUser.id ? lastMessage.createdTime : 0,
    channel.last_updated_time ? new Date(channel.last_updated_time).getTime() : 0,
  )
  const unseen = isUnread(lastOtherMessageTime, lastSeenTime)
  const numOthers = otherUsers?.length ?? 0
  const t = useT()

  // Any member, not just the ones whose names fit on the row: what the badge tells you is that a
  // Compass admin is in this conversation, which is true whether or not they were named first.
  const hasAdmin = !!otherUsers?.some((user) => isAdminUserId(user.id))

  // The row's menu: mark as read, mute, close, block and the like (`useInboxRowMenu`). On a touch
  // screen a press and hold opens it at the finger, as on a card of the people grid and on a message
  // in a conversation; with a mouse it is behind the "..." that shows on hover.
  const {items: menuItems, dialogs: menuDialogs} = useInboxRowMenu({
    channel,
    memberIds,
    leftMemberIds,
    otherUsers,
    unread: unseen,
    lastOtherMessageTime,
    onChanged,
  })
  const hold = useHoldMenu<HTMLDivElement>()

  // While someone is typing, the preview gives way to that, as in other messaging apps. With one
  // other person the row already says who, so it is "Typing…" alone; a group names the person, or
  // says several are.
  const typingName =
    typingUserIds.length === 1
      ? otherUsers
          ?.find((user) => user.id === typingUserIds[0])
          ?.name?.split(' ')[0]
          .trim()
      : undefined
  const typingLabel =
    typingUserIds.length === 0
      ? undefined
      : numOthers <= 1
        ? t('messages.typing', 'typing…')
        : typingUserIds.length > 1
          ? t('messages.typing_many', 'Several people are typing…')
          : typingName
            ? t('messages.typing_one', '{name} is typing…', {name: typingName})
            : t('messages.typing', 'typing…')
  // In place of the link's own page change, which the conversation slides in with. Not called for a
  // click that opens a new tab.
  const slideTo = (url: string) => (e: {preventDefault: () => void}) => {
    e.preventDefault()
    pushWithSlide(url)
  }
  const row = (
    // A row between hairlines, and the whole row is the link: the avatar and the padding open the
    // conversation too, so the area that answers to the pointer is the area that lights up. The
    // negative margin lets the hover fill run past the text by the row's own padding, which keeps
    // the avatars on the same left edge as the page title and the search field. The focus ring is
    // drawn inside the row for the same reason: on a phone the row reaches both screen edges, and a
    // ring outside it showed as two lines with no sides.
    <Link
      href={'/messages/' + channelId}
      onNavigate={slideTo('/messages/' + channelId)}
      className={cn(
        'flex items-center gap-3 py-3 -mx-2 px-2 sm:-mx-3 sm:px-3 focus-visible:-outline-offset-2',
        // A waiting row's hairline is under its two actions, which are not part of the link, and
        // its hover fill is the whole block's, drawn by the wrapper below.
        // Every row has that wrapper now (it holds the row's menu), so the hairline and the fill
        // are the wrapper's for all of them.
        // Touch only: without these the hold also starts the browser's own text selection (and, on
        // iOS, its link preview) underneath the menu.
        '[@media(pointer:coarse)]:select-none [@media(pointer:coarse)]:[-webkit-touch-callout:none]',
      )}
      data-testid="messages-row"
      // The hold is the link's alone: holding "Reply" or "Not for me" under a waiting row is not
      // holding the row.
      {...hold.handlers}
    >
      {/* Hidden from screen readers: the name line already says who this is, and inside a link each
          face's alt text ("… avatar") would be read out as part of the link's name. */}
      <div className="flex shrink-0" aria-hidden>
        {otherUsers && otherUsers.length > 0 ? (
          // A group is the two people the name line names, as two small faces half a face apart: 32px
          // stepped 16px is 48px, the width of one large avatar, so the stack starts on the same left
          // edge as a single face and the names of every row line up. Two, not three, and not larger:
          // the stack paints its last face in front, so a third face covered the two that are named,
          // and at a tighter step the ones behind showed as slivers. It used to be pulled left with a
          // negative margin instead, which on a phone put the stack against the edge of the screen.
          <MultipleOrSingleAvatars
            size={numOthers > 1 ? 'sm' : 'lg'}
            spacing={0.3}
            startLeft={1.3}
            avatars={otherUsers.slice(0, 2)}
            noLink
          />
        ) : (
          <Avatar size="lg" username="?" noLink />
        )}
      </div>
      <Col className={'min-w-0 flex-1 gap-0.5'}>
        <Row className={'items-baseline justify-between gap-3'}>
          <span
            className={cn(
              'min-w-0 truncate text-body text-fg',
              unseen ? 'font-semibold' : 'font-normal',
            )}
            data-testid="messages-username"
          >
            {otherUsers && otherUsers.length > 0 ? (
              <span>
                {otherUsers
                  .map((user) =>
                    user.name
                      ? user.name.split(' ')[0].trim()
                      : t('messages.deleted_user', 'Deleted user'),
                  )
                  .slice(0, 2)
                  .join(', ')}
                {otherUsers.length > 2 && (
                  <>
                    {` & ${otherUsers.length - 2}`}
                    {t('messages.more', ' more')}
                  </>
                )}
              </span>
            ) : (
              otherUserIds.length == 0 && (
                <span className="italic text-fg-subtle">
                  {t('messages.deleted_user', 'Deleted user')}
                </span>
              )
            )}
            {hasAdmin && <AdminBadge className="ml-1.5" />}
          </span>
          {/* Unread is told three times over, since the dot alone was easy to miss at the far end of
              the row: the name is heavier, the time is in the text colour, and the dot sits beside
              the time. `fg-muted`, not `fg-subtle`, for the quiet state: at caption size, and on the
              sunken hover fill, `fg-subtle` falls under AA. */}
          <Row className="shrink-0 items-center gap-1.5">
            {unseen && (
              <span className="bg-accent size-2 rounded-full">
                <span className="sr-only">{t('messages.unread', 'Unread')}</span>
              </span>
            )}
            <span
              className={cn('text-caption', unseen ? 'text-fg font-medium' : 'text-fg-muted')}
              data-testid="messages-timestamp"
            >
              {lastMessage && <ShortTimestamp time={lastMessage.createdTime} />}
            </span>
          </Row>
        </Row>
        {/* While someone is typing, the line saying so lies over the preview, which stays in the
            flow unseen: the row keeps its height, so a two-line preview giving way to one line
            does not move every row under it, twice. */}
        <div className="relative">
          {typingLabel && (
            // The accent as text: it is there for a few seconds, on the one or two rows it concerns.
            <span
              className={cn(
                'truncate text-small text-accent-fg',
                lastMessage ? 'absolute inset-x-0 top-0' : 'block',
              )}
              data-testid="messages-typing"
            >
              {typingLabel}
            </span>
          )}
          <span
            className={cn(
              'line-clamp-2 break-words text-small',
              unseen ? 'text-fg' : 'text-fg-muted',
              typingLabel && 'invisible',
            )}
            aria-hidden={!!typingLabel || undefined}
          >
            {lastMessage && (
              <>
                {lastMessage.userId == currentUser.id && (
                  <span className="text-fg-muted">{t('messages.you_prefix', 'You: ')}</span>
                )}
                {parseJsonContentToText(lastMessage.content)}
              </>
            )}
          </span>
        </div>
      </Col>
    </Link>
  )
  return (
    // The two ways out the conversation itself offers under a first message, one step earlier. Links
    // beside the row's link, not inside it: "Not for me" opens the conversation with the short no
    // ready to edit, and sends nothing (`DECLINE_QUERY_PARAM`). Under the text, so they start on the
    // name's left edge: the avatar's 48px and the row's gap.
    // The block lights up as one row, the strip with the two actions included: the fill on the link
    // alone stopped above them, over a hairline that belongs to the block. Only while the pointer is
    // on the link, though (`has-`): with it on an action, the fill would be the very colour "Reply"
    // turns on hover, and that button would show no hover at all.
    // Every row is wrapped now, waiting or not: the wrapper is what the row's menu is anchored to
    // and what sinks under a held finger. The fill also holds while the pointer is on the "..." and
    // while its menu is open, neither of which is the link.
    <div
      ref={hold.containerRef}
      className={cn(
        'group/row relative border-b border-line -mx-2 px-2 sm:-mx-3 sm:px-3',
        'transition-[background-color] duration-(--duration-fast)',
        // Only where a pointer really hovers (`@media(hover:hover)`, which Tailwind's own `hover:`
        // carries and a `has-[...:hover]` does not): a touch screen counts the element under a
        // finger as hovered until the next tap elsewhere, so a row stayed grey long after it was let
        // go. On touch the fill is the hold's own, below.
        '[@media(hover:hover)]:has-[[data-testid=messages-row]:hover]:bg-surface-sunken [@media(hover:hover)]:has-[[data-testid=messages-row-menu]:hover]:bg-surface-sunken [@media(hover:hover)]:has-[[aria-expanded=true]]:bg-surface-sunken',
        // And while the "..." has the focus, which is as long as it shows: it is drawn on a backing in
        // this fill. `:focus`, not `:focus-visible`: the focus comes back to it when its menu closes.
        '[@media(hover:hover)]:has-[[data-testid=messages-row-menu]:focus]:bg-surface-sunken',
        // The hold: the row gives by a hair just before its menu opens and lets go as it does, as a
        // card of the people grid does (98.5%, see `ProfilePreview`). While the menu is open the
        // other rows step back instead (`INBOX_STEP_BACK`); the held one keeps its place and its fill.
        // `scale`, not `transform`: it is the property Tailwind's `scale-*` sets.
        'motion-safe:transition-[background-color,scale,opacity]',
        hold.sunk && 'scale-[0.985] duration-(--duration-instant) ease-out',
        // The held row takes the hover fill as it sinks and keeps it for as long as its menu is
        // open, the finger lifted or not: it says which conversation the menu is about. Martin
        // asked for it (2026-12-09), after trying the hold with no change of ground at all.
        (hold.sunk || hold.open) && 'bg-surface-sunken',
        !hold.open && 'group-has-[[data-press-open]]/inbox:opacity-40',
      )}
      data-testid={waiting ? 'messages-waiting-row' : undefined}
      data-press-open={hold.open || undefined}
    >
      {row}
      {waiting && (
        <Row className="gap-2 pb-3 pl-15">
          <Link
            href={'/messages/' + channelId}
            onNavigate={slideTo('/messages/' + channelId)}
            className={buttonClass('2xs', 'secondary')}
          >
            {t('messages.decline.reply', 'Reply')}
          </Link>
          {canDeclineFromRow(channel) && (
            <Link
              href={`/messages/${channelId}?${DECLINE_QUERY_PARAM}=1`}
              onNavigate={slideTo(`/messages/${channelId}?${DECLINE_QUERY_PARAM}=1`)}
              className={buttonClass('2xs', 'quiet')}
              data-testid="messages-waiting-decline"
            >
              {t('messages.decline.not_for_me', 'Not for me')}
            </Link>
          )}
        </Row>
      )}
      {/* The "..." of a mouse: beside the link, not inside it, in the block's bottom right corner.
          That is the end of the preview's last line, where the text is cut anyway, or the free end
          of the strip of a waiting row; under the time it lay across the middle of the first line.
          Shown on hover, on keyboard focus and while its menu is open, as the "..." of a message is
          in a conversation; never on a touch screen, where the hold opens the same entries.
          The preview runs under it, so it sits on a backing in the row's hover fill that fades in
          over 32px (`before:`), as the buttons of a card do on the people grid: a hard edge cut the
          last word in half. The backing takes no clicks; they stay the link's.
          `z-20` while open: the "..." of the rows below are invisible, not absent, and lower in the
          page, so they would take the clicks meant for the menu lying over them. */}
      <DropdownMenu
        items={menuItems}
        closeOnClick
        menuWidth="w-56"
        testId="messages-row-menu"
        className={cn(
          'absolute! right-2 z-10 opacity-0 transition-opacity sm:right-3',
          // Centred on what it sits beside: the preview's last line (20px, 12px above the hairline),
          // or the two pills of a waiting row (28px, 12px above it), whose height it then takes.
          waiting ? 'bottom-3' : 'bottom-2.5',
          'bg-surface-sunken pl-2 pointer-events-none *:pointer-events-auto',
          'before:absolute before:inset-y-0 before:right-full before:w-8 before:pointer-events-none',
          'before:bg-linear-to-r before:from-transparent before:to-surface-sunken',
          // Shown exactly when the row is filled (the wrapper's rule above), not on any hover of the
          // block: over "Reply" the row is not filled, and the backing would be a grey patch.
          '[@media(hover:hover)]:group-has-[[data-testid=messages-row]:hover]/row:opacity-100 hover:opacity-100 focus-within:opacity-100',
          'has-[[aria-expanded=true]]:z-20 has-[[aria-expanded=true]]:opacity-100',
          '[@media(pointer:coarse)]:hidden',
        )}
        // The chip of a message in a conversation, but it keeps its `surface` fill under the pointer
        // and while open: there the chip turns `surface-sunken` on the page, and here that is the
        // fill of the row behind it, so the chip would lose its ground exactly when it is aimed at.
        // No shadow either: there the chip lies across a bubble's edge and floats; here it sits in
        // the row, beside "Reply" and "Not for me" on a waiting row, and is one of the row's controls.
        // On that row it is as tall as they are (28px); beside the preview it stays the 24px of a
        // line of text with a little air, so that it does not reach into the line above.
        buttonClass={cn(
          'bg-surface text-fg-muted hover:text-fg aria-expanded:text-fg ring-line rounded-control px-1.5 ring-1',
          waiting ? 'h-7' : 'py-0.5',
        )}
      />
      {/* Outside the link: its taps must not count as presses on the row. */}
      <PressMenu
        open={hold.open}
        onClose={hold.close}
        point={hold.point}
        items={menuItems}
        className="w-56"
        testId="messages-row-press-menu"
      />
      {menuDialogs}
    </div>
  )
}

/** The time of the last message, short enough to share a line with the name: "3h" or "4d" inside a
 *  week, then the date. The full date and time stay in the tooltip. */
function ShortTimestamp(props: {time: number}) {
  const {time} = props
  const isClient = useIsClient()
  const {locale} = useLocale()
  const t = useT()
  return (
    <DateTimeTooltip className="whitespace-nowrap" time={time}>
      {isClient ? shortTimestamp(time, t, locale) : <></>}
    </DateTimeTooltip>
  )
}
