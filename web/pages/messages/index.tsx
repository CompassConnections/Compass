import {
  ArchiveBoxIcon,
  EllipsisVerticalIcon,
  NoSymbolIcon,
  UserMinusIcon,
  XMarkIcon,
} from '@heroicons/react/24/solid'
import {ChatMessage} from 'common/chat-message'
import {isAdminUserId} from 'common/envs/constants'
import {PrivateMessageChannel} from 'common/supabase/private-messages'
import {User} from 'common/user'
import {filterDefined} from 'common/util/array'
import {parseJsonContentToText} from 'common/util/parse'
import {forEach, keyBy, uniq} from 'lodash'
import Link from 'next/link'
import {useEffect, useRef, useState} from 'react'
import {FaUserSlash} from 'react-icons/fa'
import DropdownMenu from 'web/components/comments/dropdown-menu'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {EmailVerificationPrompt} from 'web/components/messaging/email-verification-prompt'
import NewMessageButton from 'web/components/messaging/new-message-button'
import {MultipleOrSingleAvatars} from 'web/components/multiple-or-single-avatars'
import {PageBase} from 'web/components/page-base'
import {SafetyLink} from 'web/components/safety-note'
import {SEO} from 'web/components/SEO'
import {Avatar} from 'web/components/widgets/avatar'
import {DateTimeTooltip} from 'web/components/widgets/datetime-tooltip'
import {screenTitle} from 'web/components/widgets/headings'
import {Input} from 'web/components/widgets/input'
import {AdminBadge} from 'web/components/widgets/user-link'
import {useFirebaseUser} from 'web/hooks/use-firebase-user'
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
import {closedBy, isClosedInboxRow} from 'web/lib/closed-conversations'
import {useLocale, useT} from 'web/lib/locale'
import {DisplayUser, MAX_DISPLAY_USERS} from 'web/lib/supabase/users'
import {cn} from 'web/lib/util/cn'
import {shortTimestamp} from 'web/lib/util/time'

export default function MessagesPage() {
  useRedirectIfSignedOut()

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

type MessagesView = 'all' | 'closed' | 'banned' | 'blocked' | 'deleted'

export function MessagesContent(props: {currentUser: User}) {
  const {currentUser} = props
  const t = useT()
  const viewLabels: Record<Exclude<MessagesView, 'all'>, string> = {
    closed: t('messages.menu.closed', 'Closed conversations'),
    banned: t('messages.menu.banned_users', 'Banned users'),
    blocked: t('messages.menu.blocked_users', 'Blocked users'),
    deleted: t('messages.menu.deleted_users', 'Deleted accounts'),
  }
  const {channels, memberIdsByChannelId, leftMemberIdsByChannelId} =
    useSortedPrivateMessageMemberships(currentUser.id)
  const {lastSeenChatTimeByChannelId} = useUnseenPrivateMessageChannels(true)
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

  const rows = channels?.map((channel) => {
    // Fall back to the people who left only when no one else is still here, so the row names
    // who you can still talk to rather than everyone who ever passed through.
    const activeIds = memberIdsByChannelId?.[channel.channel_id] ?? []
    const userIds = activeIds.length
      ? activeIds
      : uniq(leftMemberIdsByChannelId?.[channel.channel_id] ?? [])
    // undefined while the batch is still loading, so the row keeps its placeholder avatar
    // instead of flashing "Deleted user".
    const otherUsers = allUsers ? filterDefined(userIds.map((id) => usersById[id])) : undefined
    // Deleted when nobody else is in the room and nobody left it either — the account is gone, the
    // same test the thread page uses for its "they deleted their account" notice — or when everyone
    // who is left resolves to a user without a name. Known from the memberships alone, so it needs
    // no batch. Blocked when everyone else in the room is someone you blocked; banned when everyone
    // else is banned, the same rule the thread page uses to stop you writing into it. Your own block
    // wins over Compass's ban when both apply, since the block is the one you can act on from here.
    // Unknown while the member batch loads, so those rows stay in the default list rather than
    // flashing into a side list.
    // Closed (docs/closed-conversations.md) sits after blocked, which is the stronger of your two
    // calls, and before banned: a closed thread is one you or they chose to end, whoever they are.
    // Known from the memberships and seen times alone, so it does not wait for the member batch.
    const closedRow = isClosedInboxRow({
      closed: closedBy({
        memberIds: memberIdsByChannelId?.[channel.channel_id] ?? [],
        leftMemberIds: leftMemberIdsByChannelId?.[channel.channel_id] ?? [],
        myStatus: channel.status,
      }),
      lastOtherMessageTime: channel.last_updated_time,
      lastSeenTime: lastSeenChatTimeByChannelId[channel.channel_id],
    })
    const rowView: MessagesView =
      userIds.length === 0 || (!!otherUsers?.length && otherUsers.every((user) => !user.name))
        ? 'deleted'
        : otherUsers?.length && otherUsers.every((user) => isBlocked(privateUser, user.id))
          ? 'blocked'
          : closedRow
            ? 'closed'
            : !otherUsers?.length
              ? 'all'
              : otherUsers.every((user) => user.isBannedFromPosting)
                ? 'banned'
                : 'all'
    return {channel, userIds, otherUsers, rowView}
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

  // The store-review ask used to live here, on a six-second timer. It almost never fired: this list
  // is somewhere people pass through on the way into a thread, so the tap that followed unmounted the
  // page and cancelled it. It now hangs off leaving a conversation instead — see
  // `useReviewPromptOnConversationExit` in `web/hooks/use-review-prompt.ts`, which still lands the
  // card here, just on the way back out rather than the way in.

  return (
    // One reading column, the width of the notifications page. At the full page width a preview ran
    // to one 200-character line and the time sat a screen away from the name it belongs to.
    <Col className="mx-auto w-full max-w-3xl">
      <Row className="justify-between items-center mb-4">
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
      {!!channels?.length && (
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
      <Col className={'w-full'} data-testid="messages-table">
        {channels && listedRows?.length === 0 && view === 'all' && (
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
        {filteredRows?.map(({channel, userIds, otherUsers}) => (
          <MessageChannelRow
            key={channel.channel_id}
            otherUserIds={userIds}
            otherUsers={otherUsers}
            currentUser={currentUser}
            channel={channel}
            lastSeenTime={lastSeenChatTimeByChannelId[channel.channel_id]}
            lastMessage={lastMessages[channel.channel_id]}
            typingUserIds={typingByChannel[channel.channel_id]}
          />
        ))}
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

export const MessageChannelRow = (props: {
  otherUserIds: string[]
  // Fetched once for the whole page by MessagesContent; undefined while that batch is in flight.
  otherUsers: DisplayUser[] | undefined
  currentUser: User
  channel: PrivateMessageChannel
  lastSeenTime: Date | undefined
  lastMessage?: ChatMessage
  /** The members with a message on its way right now (`useTypingByChannel`). */
  typingUserIds?: string[]
}) => {
  const {
    otherUserIds,
    otherUsers,
    lastSeenTime,
    currentUser,
    channel,
    lastMessage,
    typingUserIds = [],
  } = props
  const channelId = channel.channel_id
  const unseen = lastSeenTime ? new Date(lastMessage?.createdTime ?? 0) > lastSeenTime : false
  const numOthers = otherUsers?.length ?? 0
  const t = useT()

  // Any member, not just the ones whose names fit on the row: what the badge tells you is that a
  // Compass admin is in this conversation, which is true whether or not they were named first.
  const hasAdmin = !!otherUsers?.some((user) => isAdminUserId(user.id))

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
  return (
    // A row between hairlines, and the whole row is the link: the avatar and the padding open the
    // conversation too, so the area that answers to the pointer is the area that lights up. The
    // negative margin lets the hover fill run past the text by the row's own padding, which keeps
    // the avatars on the same left edge as the page title and the search field. The focus ring is
    // drawn inside the row for the same reason: on a phone the row reaches both screen edges, and a
    // ring outside it showed as two lines with no sides.
    <Link
      href={'/messages/' + channelId}
      className={
        'flex items-center gap-3 border-b border-line py-3 -mx-2 px-2 sm:-mx-3 sm:px-3 transition-colors duration-(--duration-fast) hover:bg-surface-sunken focus-visible:-outline-offset-2'
      }
      data-testid="messages-row"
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
