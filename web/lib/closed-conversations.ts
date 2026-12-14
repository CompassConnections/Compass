/**
 * The client's half of closed conversations (docs/closed-conversations.md), as pure functions so
 * they can be tested without a page: which inbox list a conversation belongs in, and when the kind
 * decline is offered under a first message. The server enforces all of it again; these only decide
 * what is drawn.
 */
import {isDeclineOfferedFor} from 'common/closed-conversations'
import {WAITING_ANSWER_MAX_DAYS} from 'common/waiting-answers'
import {isUnread} from 'web/lib/channel-seen-times'

/** Who has closed a conversation, from the caller's side. Groups are never closed. */
export type ClosedBy = 'none' | 'me' | 'other' | 'both'

export function closedBy(props: {
  /** Other members still in the channel. */
  memberIds: string[]
  /** Other members whose status is 'left'. */
  leftMemberIds: string[]
  /** The caller's own status, as `get-channel-memberships` sends it. */
  myStatus: string | undefined
}): ClosedBy {
  const {memberIds, leftMemberIds, myStatus} = props
  // A 1:1 channel has exactly two member rows: the caller and one other, whatever their status.
  if (memberIds.length + leftMemberIds.length !== 1) return 'none'
  const me = myStatus === 'left'
  const other = leftMemberIds.length === 1
  return me && other ? 'both' : me ? 'me' : other ? 'other' : 'none'
}

/**
 * Whether an inbox row goes under Closed conversations rather than the main list. A conversation the
 * member closed goes there at once. One the other member closed stays in the main list while it holds
 * something the member has not read (their decline, say), and moves by itself once it is read: the
 * seen time is the only state, so a reopen and a new message bring it back unread to the main list.
 */
export function isClosedInboxRow(props: {
  closed: ClosedBy
  /** When the other member last wrote (not counting system lines), or null if they never did. */
  lastOtherMessageTime: string | number | Date | null | undefined
  /** When the member last read the conversation, or undefined if never (or not loaded yet). */
  lastSeenTime: Date | undefined
}) {
  const {closed, lastOtherMessageTime, lastSeenTime} = props
  if (closed === 'none') return false
  if (closed === 'me' || closed === 'both') return true
  if (!lastOtherMessageTime) return true
  if (!lastSeenTime) return false
  // The inbox's own reading of "unread", so that a row is never read and still in the main list.
  return !isUnread(lastOtherMessageTime, lastSeenTime)
}

type FirstMessageState = {
  closed: ClosedBy
  isOneOnOne: boolean
  myId: string
  firstMessageUserId: string | null | undefined
  hasWritten: boolean
  composerReplaced: boolean
}

/**
 * A first message the member has not answered: a 1:1 conversation whose first message is the other
 * person's, in which the member has written nothing at all, that nobody has closed, and where
 * nothing else (a block, a ban, a deleted account) has already replaced the composer.
 */
export function isUnansweredFirstMessage(props: FirstMessageState) {
  const {closed, isOneOnOne, myId, firstMessageUserId, hasWritten, composerReplaced} = props
  return (
    isOneOnOne &&
    closed === 'none' &&
    !composerReplaced &&
    !hasWritten &&
    !!firstMessageUserId &&
    firstMessageUserId !== myId
  )
}

/**
 * Whether "Reply / Not for me" is offered under the conversation: under a first message the member
 * has not answered (`isUnansweredFirstMessage`), unless an admin wrote it (`isDeclineOfferedFor`).
 * That one is answered or left alone, and closed from the conversation's menu like any other.
 */
export function canOfferDecline(props: FirstMessageState) {
  return (
    isUnansweredFirstMessage(props) &&
    !!props.firstMessageUserId &&
    isDeclineOfferedFor(props.firstMessageUserId)
  )
}

/**
 * Whether a first message is waiting for the member's answer (docs/waiting-answers.md): the
 * member has not answered it (`isUnansweredFirstMessage`), the conversation is in the inbox's main
 * list, and its first message is not older than `WAITING_ANSWER_MAX_DAYS`. Read or not: reading a
 * message is not answering it. An admin's first message waits like any other; it is only the kind
 * decline that is not offered under it (`canOfferDecline`).
 *
 * Decides the "Waiting for your answer" group of the inbox and the mark on the messages icon. From
 * the channel list alone, which carries who opened the conversation from API 1.119.0 on; with an
 * older API nothing is waiting.
 */
export function isWaitingForAnswer(props: {
  channel: {
    first_message_user_id?: string | null
    first_message_time?: string | null
    has_written?: boolean
    /** The caller's own status. */
    status?: string
  }
  /** Other members still in the channel, and the ones whose status is 'left'. */
  memberIds: string[]
  leftMemberIds: string[]
  myId: string
  /** The member wrote since the list was fetched (their message is the last one). */
  wroteSince?: boolean
  /** In the inbox's default list (`inboxView`): not blocked, banned or a deleted account. */
  inMainList: boolean
  now?: number
}) {
  const {channel, memberIds, leftMemberIds, myId, wroteSince, inMainList, now = Date.now()} = props
  if (!channel.first_message_time) return false
  const waitedMs = now - new Date(channel.first_message_time).getTime()
  if (waitedMs > WAITING_ANSWER_MAX_DAYS * 24 * 60 * 60 * 1000) return false
  return isUnansweredFirstMessage({
    closed: closedBy({memberIds, leftMemberIds, myStatus: channel.status}),
    isOneOnOne: memberIds.length + leftMemberIds.length === 1,
    myId,
    firstMessageUserId: channel.first_message_user_id,
    hasWritten: !!channel.has_written || !!wroteSince,
    composerReplaced: !inMainList,
  })
}
