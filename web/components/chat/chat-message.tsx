import {EllipsisHorizontalIcon, FlagIcon, PencilIcon, TrashIcon} from '@heroicons/react/24/outline'
import {DisplayUser} from 'common/api/user-types'
import {ChatMessage} from 'common/chat-message'
import {compassUserId} from 'common/profiles/constants'
import {first, last} from 'lodash'
import Link from 'next/link'
import {Dispatch, memo, SetStateAction, useState} from 'react'
import {DeleteMessageModal} from 'web/components/chat/delete-message-modal'
import {MessageActions} from 'web/components/chat/message-actions'
import {isEntering, MessageBubble} from 'web/components/chat/message-bubble'
import {MessageReactions} from 'web/components/chat/message-reactions'
import {MessageTime} from 'web/components/chat/message-time'
import {splitEdgeMedia} from 'web/components/chat/picture-only'
import DropdownMenu, {DropdownItem} from 'web/components/comments/dropdown-menu'
import {Col} from 'web/components/layout/col'
import {Modal, MODAL_CLASS} from 'web/components/layout/modal'
import {Row} from 'web/components/layout/row'
import {MultipleOrSingleAvatars} from 'web/components/multiple-or-single-avatars'
import {Avatar} from 'web/components/widgets/avatar'
import {Content} from 'web/components/widgets/editor'
import {UserAvatarAndBadge} from 'web/components/widgets/user-link'
import {useT} from 'web/lib/locale'
import {TranscriptMessage} from 'web/lib/outgoing-messages'
import {cn} from 'web/lib/util/cn'

// Long-press on a message to open the emoji picker — off, along with every other way to add a
// reaction (`MESSAGE_REACTIONS_ENABLED`, docs/message-reactions.md). Existing ones still show. On a
// touch screen the hold now opens `MessageBubble`'s menu, which is where "Add Reaction" would return.

/**
 * While one message's press menu is open, the rest of the thread steps back: everything else fades
 * to 40% and the held message stays as it is, as the other cards do on the people grid
 * (`ProfilePreview`). Keyed on the bubble's `data-press-open` inside the thread's `group/thread`
 * (pages/messages/[channelId].tsx); the row that holds the open bubble is left out by `not-has`.
 * The fade eases over `--duration-fast`, and with reduced motion it switches without easing.
 */
export const THREAD_STEP_BACK = cn(
  'motion-safe:transition-opacity motion-safe:duration-(--duration-fast)',
  'not-has-[[data-press-open]]:group-has-[[data-press-open]]/thread:opacity-40',
)

const SENDER_NAME = cn(
  'self-start pl-3 text-caption font-medium text-fg-muted hover:text-fg',
  'rounded-detail outline-hidden focus-visible:ring-2 focus-visible:ring-focus',
  THREAD_STEP_BACK,
)

export function ChatMessageItem(props: {
  chats: TranscriptMessage[]
  currentUser: DisplayUser | undefined | null
  otherUser?: DisplayUser | null
  onReplyClick?: (chat: ChatMessage) => void
  beforeSameUser: boolean
  firstOfUser: boolean
  hideAvatar: boolean
  /** The sender's first name, drawn above the first message of a run in a group (where avatars
   *  are shown). Not in a 1-on-1: there is only one person it could be. */
  senderName?: string
  /** Given beside a group's members panel: the sender's avatar and name show their profile there
   *  instead of leaving the conversation for their profile page. */
  onSelectSender?: () => void
  onRequestEdit?: (chat: ChatMessage) => void
  /** Reports the other person from one of their messages. Passed only in a 1:1 conversation. */
  onReport?: (chat: ChatMessage) => void
  setMessages?: Dispatch<SetStateAction<ChatMessage[] | undefined>>
}) {
  const {
    chats,
    onReplyClick,
    currentUser,
    otherUser,
    beforeSameUser,
    firstOfUser,
    hideAvatar,
    senderName,
    onSelectSender,
    onRequestEdit,
    onReport,
    setMessages,
  } = props
  const t = useT()
  const chat = first(chats)

  if (!chat) return null

  // console.log('chat', chat)

  const isMe = currentUser?.id === chat.userId
  const {username, avatarUrl, id} =
    !isMe && otherUser
      ? otherUser
      : isMe && currentUser
        ? currentUser
        : {username: '', avatarUrl: undefined, id: ''}

  return (
    <Row
      className={cn(
        '@container items-end justify-start gap-1',
        isMe && 'flex-row-reverse',
        firstOfUser ? 'mt-2' : 'mt-1',
      )}
    >
      {!isMe && !hideAvatar && (
        <MessageAvatar
          beforeSameUser={beforeSameUser}
          username={username}
          userAvatarUrl={avatarUrl}
          userId={id}
          onSelect={onSelectSender}
          selectLabel={
            senderName
              ? t('messages.members_panel.show_profile', "Show {name}'s profile", {
                  name: senderName,
                })
              : undefined
          }
        />
      )}
      {/* The bubble itself is capped at ~80 characters (below); this only keeps a small gutter on the
          far side so their messages read as theirs by position too, not just by colour. */}
      <Col className="sm:max-w-[calc(100vw-6rem)] md:max-w-[calc(100%-3rem)]">
        <Col className="gap-1">
          {/* Who is speaking, once per run. `pl-3` is the bubble's own padding, so the name sits
              over the first letter of the message. Quiet: it labels the bubble, it is not a line of
              the conversation. */}
          {!isMe &&
            !hideAvatar &&
            firstOfUser &&
            senderName &&
            (onSelectSender ? (
              <button
                type="button"
                onClick={onSelectSender}
                className={cn(SENDER_NAME, 'cursor-pointer')}
              >
                {senderName}
              </button>
            ) : username ? (
              <Link href={`/${username}`} className={SENDER_NAME}>
                {senderName}
              </Link>
            ) : (
              <span className={SENDER_NAME}>{senderName}</span>
            ))}
          {chats.map((chat, i) => (
            <ChatMessageRow
              // The same before and after a message being sent is stored, so its bubble stays put.
              key={chat.clientKey ?? chat.id}
              chat={chat}
              isMe={isMe}
              // The run is every message in a row from this person, not only this item's (an item
              // holds those sent within two minutes of each other).
              startsRun={firstOfUser && i === 0}
              onReplyClick={onReplyClick}
              onRequestEdit={onRequestEdit}
              onReport={onReport}
              setMessages={setMessages}
            />
          ))}
        </Col>
      </Col>
      <div className={cn(isMe ? 'pr-1' : '', 'pb-2')}></div>
    </Row>
  )
}

/**
 * One message in a run from the same person: the bubble, its reactions, and beside it the "..." and
 * the timestamp.
 *
 * Edit and Delete, on your own messages, are reached two ways from the one list built here: with a
 * mouse, a "..." box that fades in at the bubble's top-right corner while the row is hovered; on touch, the bubble's
 * press-and-hold menu (`MessageBubble`), with no "..." at all. Someone else's message has neither.
 *
 * Report, on someone else's message in a 1:1 conversation, is reached the same two ways. It opens the
 * report form with that message marked (docs/reported-conversations.md).
 */
function ChatMessageRow(props: {
  chat: TranscriptMessage
  isMe: boolean
  /** The first message of a run from one person (`MessageBubble`). */
  startsRun: boolean
  onReplyClick?: (chat: ChatMessage) => void
  onRequestEdit?: (chat: ChatMessage) => void
  onReport?: (chat: ChatMessage) => void
  setMessages?: Dispatch<SetStateAction<ChatMessage[] | undefined>>
}) {
  const {chat, isMe, startsRun, onReplyClick, onRequestEdit, onReport, setMessages} = props
  const t = useT()
  // Bumped to open the emoji picker; undefined until the first time.
  const [emojiKey, setEmojiKey] = useState<number | undefined>(undefined)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  // A message under a minute old showed no time while the time was its age: "12s" beside what was
  // just sent says nothing, and it would stay wrong until the next render. It is a time of day now
  // (`MessageTime`), true from the moment the message is sent, so it shows at once.
  // Not while it is being sent: there is no stored message to edit or delete yet.
  const canModify = isMe && !chat.sending && chat.visibility !== 'system_status' && !!onReplyClick

  const ownerItems: DropdownItem[] = canModify
    ? [
        ...(onRequestEdit
          ? [
              {
                name: t('messages.action.edit', 'Edit'),
                icon: <PencilIcon className="size-icon-sm" aria-hidden />,
                onClick: () => onRequestEdit(chat),
              },
            ]
          : []),
        {
          name: t('messages.action.delete', 'Delete'),
          icon: <TrashIcon className="size-icon-sm" aria-hidden />,
          onClick: () => setConfirmingDelete(true),
        },
      ]
    : []
  const otherItems: DropdownItem[] =
    !isMe && onReport && chat.visibility !== 'system_status'
      ? [
          {
            name: t('messages.menu.report', 'Report'),
            icon: <FlagIcon className="size-icon-sm" aria-hidden />,
            onClick: () => onReport(chat),
          },
        ]
      : []

  // Text that starts or ends on pictures or videos (`splitEdgeMedia`): the text keeps the bubble and
  // the media go above or under it. The "..." then belongs to the first of those blocks and the
  // timestamp to the last, so `MessageBubble` places both; otherwise they sit around it here.
  const split = chat.visibility === 'system_status' ? null : splitEdgeMedia(chat.content)

  const menu = (
    <DropdownMenu
      items={[...ownerItems, ...otherItems]}
      closeOnClick={true}
      icon={<EllipsisHorizontalIcon className="size-icon" aria-hidden />}
      menuWidth="w-40"
      testId="message-actions-button"
      className={cn(
        'absolute! -top-3 right-2 z-10 opacity-0 transition-opacity',
        'group-hover/message:opacity-100 focus-within:opacity-100 has-[[aria-expanded=true]]:opacity-100',
        '[@media(pointer:coarse)]:hidden',
      )}
      buttonClass="bg-surface text-fg-muted hover:text-fg hover:bg-surface-sunken aria-expanded:bg-surface-sunken aria-expanded:text-fg ring-line shadow-overlay rounded-control px-1.5 py-0.5 ring-1"
    />
  )
  // `group-last/message`, the row by name: under a bubble the timestamp is inside the inner `group`
  // too, which would otherwise count as a last child of its own.
  // On the bubble's bottom edge, like the avatar on the other side (`MessageAvatar`): it had `mb-2`,
  // which centred it on the last line of text and left it 8px above the foot of a picture.
  // No gap in this row: the row below holds nothing while the reply button is commented out, and
  // with `gap-1` it still pushed the time 4px further from the other person's bubbles than from
  // your own (under `flex-row-reverse` the empty row falls on the far side).
  const timestamp = (
    <Row className="mr-1 items-center text-caption">
      {chat.visibility !== 'system_status' && (
        <Row className={'items-center gap-3'}>
          {/*{!isMe &&*/}
          {/*    <Link*/}
          {/*        href={'/' + username}*/}
          {/*        className="text-ink-500 dark:text-ink-600 pl-3 text-sm"*/}
          {/*    >*/}
          {/*      {name}*/}
          {/*    </Link>*/}
          {/*}*/}
          {onReplyClick && (
            <div className="flex items-center gap-1">
              {/*<button*/}
              {/*  className="text-ink-400 hover:text-ink-600"*/}
              {/*  onClick={() => onReplyClick?.(chat)}*/}
              {/*>*/}
              {/*  <ReplyIcon className="h-4 w-4"/>*/}
              {/*</button>*/}
            </div>
          )}
        </Row>
      )}
      <MessageTime
        time={chat.createdTime}
        sending={chat.sending}
        className="hidden group-last/message:block"
      />
    </Row>
  )

  return (
    <div
      className={cn(
        'group group/message flex items-end gap-1',
        isMe && 'flex-row-reverse',
        THREAD_STEP_BACK,
      )}
      // The list goes to its end for it (`usePaginatedScrollingMessages`).
      data-entering={isEntering(chat) ? (isMe ? 'own' : 'other') : undefined}
    >
      <div className="group relative">
        <MessageBubble
          chat={chat}
          isMe={isMe}
          ownerItems={ownerItems}
          otherItems={otherItems}
          onAddReaction={() => setEmojiKey((k) => (k ?? 0) + 1)}
          split={split}
          corner={menu}
          aside={timestamp}
          startsRun={startsRun}
        />
        {/* Mouse only: hidden where the pointer is a finger, which gets the hold instead. Faded in
            rather than mounted on hover, and kept visible while it has focus or its menu is open, so
            it is reachable by keyboard and stays put on the way to the menu.
            A small box sitting across the bubble's top-right edge, with its own surface and hairline
            so it reads as a control on either bubble colour. Mostly above the bubble, so it covers
            almost none of the first line. */}
        {!split && menu}
        {/* Hidden host for emoji picker, opened via long-press (from the press menu, while reactions
            are enabled) */}
        <div className={cn('absolute -mt-2', isMe ? 'right-40' : 'left-40')}>
          <MessageActions
            message={{
              id: chat.id,
              userId: chat.userId,
              content: chat.content,
              isEdited: chat.isEdited,
              reactions: chat.reactions,
            }}
            setMessages={setMessages}
            hideTrigger
            openEmojiPickerKey={emojiKey}
          />
        </div>
        <MessageReactions
          message={{
            id: chat.id,
            reactions: chat.reactions as Record<string, string[]> | undefined,
          }}
          className={cn('ml-2', isMe ? 'justify-end' : 'justify-start')}
          setMessages={setMessages}
        />
      </div>
      {/* Beside the bubble, on its free side: the timestamp (last message of a run only). */}
      {!split && timestamp}
      {/* Outside the bubble's press container, so a hold inside the dialog is not a hold on it. */}
      <DeleteMessageModal
        open={confirmingDelete}
        setOpen={setConfirmingDelete}
        messageId={chat.id}
        setMessages={setMessages}
      />
    </div>
  )
}

export const SystemChatMessageItem = memo(function SystemChatMessageItem(props: {
  chats: ChatMessage[]
  otherUsers: DisplayUser[] | undefined
}) {
  const {chats, otherUsers} = props
  const chat = last(chats)
  const [showUsers, setShowUsers] = useState(false)
  if (!chat) return null
  const totalUsers = otherUsers?.length || 1
  const hideAvatar =
    (chat.visibility === 'system_status' && chat.userId === compassUserId && chats.length === 1) ||
    totalUsers < 2
  return (
    <Row className={cn('flex-row-reverse items-center gap-1', THREAD_STEP_BACK)}>
      <Row className="grow" />
      <Col className={cn('grow-y justify-end pb-2')}>
        <MessageTime time={chat.createdTime} />
      </Col>
      <Col className="max-w-[calc(100vw-6rem)] md:max-w-[80%]">
        <Col className={cn(' bg-surface  px-1 py-2 text-small italic')}>
          {totalUsers > 1 ? (
            <span>
              {totalUsers} user{totalUsers > 1 ? 's' : ''} joined the chat!
            </span>
          ) : (
            <>
              <Content content={chat.content} size={'sm'} />
              {chat.visibility !== 'system_status' && (
                <div className="invisible absolute right-0 top-0 -mt-2 flex translate-x-2 items-center opacity-0 transition-all group-hover:visible group-hover:translate-x-0 group-hover:opacity-100">
                  <MessageActions
                    message={{
                      id: chat.id,
                      userId: chat.userId,
                      content: chat.content,
                      isEdited: chat.isEdited,
                      reactions: chat.reactions,
                    }}
                  />
                </div>
              )}
            </>
          )}
        </Col>
      </Col>
      {!hideAvatar && (
        <MultipleOrSingleAvatars
          size={'xs'}
          spacing={0.3}
          startLeft={0.6}
          avatars={otherUsers || []}
          onClick={() => setShowUsers(true)}
        />
      )}
      {showUsers && (
        <MultiUserModal
          showUsers={showUsers}
          setShowUsers={setShowUsers}
          otherUsers={otherUsers ?? []}
        />
      )}
    </Row>
  )
})
export const MultiUserModal = (props: {
  showUsers: boolean
  setShowUsers: (show: boolean) => void
  otherUsers: DisplayUser[]
}) => {
  const {showUsers, setShowUsers, otherUsers} = props
  return (
    <Modal open={showUsers} setOpen={setShowUsers} compact>
      <Col className={cn(MODAL_CLASS)}>
        {otherUsers?.map((user) => (
          <Row key={user.id} className={'w-full items-center justify-start gap-2'}>
            <UserAvatarAndBadge user={user} />
          </Row>
        ))}
      </Col>
    </Modal>
  )
}

// Exported for the "… is typing" dots of a group (`TypingIndicator`), which carry the avatar of the
// message they announce.
export function MessageAvatar(props: {
  beforeSameUser: boolean
  userAvatarUrl?: string
  username?: string
  userId: string
  // Beside a group's members panel: a click shows this member there instead of opening their page.
  onSelect?: () => void
  selectLabel?: string
  className?: string
}) {
  const {beforeSameUser, userAvatarUrl, username, onSelect, selectLabel, className} = props
  return (
    <Col
      className={cn(
        beforeSameUser ? 'pointer-events-none invisible' : '',
        // Its foot on the foot of the run's last bubble, whose square corner on this side points
        // at it. It had `pb-2`, which centred it on a one-line bubble and left it floating beside
        // a taller one or a picture.
        'grow-y justify-end pr-1',
        THREAD_STEP_BACK,
        className,
      )}
    >
      {onSelect ? (
        <button
          type="button"
          onClick={onSelect}
          aria-label={selectLabel}
          title={selectLabel}
          className="flex cursor-pointer rounded-full outline-hidden focus-visible:ring-2 focus-visible:ring-focus"
        >
          <Avatar avatarUrl={userAvatarUrl} username={username} size="xs" noLink />
        </button>
      ) : (
        <Avatar avatarUrl={userAvatarUrl} username={username} size="xs" />
      )}
    </Col>
  )
}
