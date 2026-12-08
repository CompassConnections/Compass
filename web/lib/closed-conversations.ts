/**
 * The client's half of closed conversations (docs/closed-conversations.md), as pure functions so
 * they can be tested without a page: which inbox list a conversation belongs in, and when the kind
 * decline is offered under a first message. The server enforces all of it again; these only decide
 * what is drawn.
 */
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

/**
 * Whether "Reply / Not for me" is offered under the conversation: a 1:1 conversation whose first
 * message is the other person's, which the member has not answered at all, that nobody has closed,
 * and where nothing else (a block, a ban, a deleted account) has already replaced the composer.
 */
export function canOfferDecline(props: {
  closed: ClosedBy
  isOneOnOne: boolean
  myId: string
  firstMessageUserId: string | null | undefined
  hasWritten: boolean
  composerReplaced: boolean
}) {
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
