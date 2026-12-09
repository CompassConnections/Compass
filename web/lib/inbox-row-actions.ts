import {closedBy} from 'web/lib/closed-conversations'

/**
 * What the menu of an inbox row offers (a press and hold on a phone, the "..." on hover with a
 * mouse), in the order it is listed. Pure, so the rule can be tested without a page.
 *
 * It is the conversation's own menu (pages/messages/[channelId].tsx) without what needs the
 * messages in sight: Report, which can point at one message and attaches the conversation, See
 * members and Copy as plain text stay in the conversation. Two entries are the row's own: the other
 * member's profile, which the conversation reaches by its header, and Mark as read.
 *
 * The conditions are the conversation's: nothing to mute where nobody can write (a deleted or banned
 * account, a conversation the member closed), a block is a call about one person, a 1:1 conversation
 * is closed where a group is left (docs/closed-conversations.md).
 *
 * One rule is the row's own: across a block, in either direction, the row offers the block and
 * nothing else. Neither side can write, so there is nothing to mute, and closing would change
 * nothing in sight: the conversation stays under Blocked users, which wins over Closed (`inboxView`).
 */
export type InboxRowAction =
  | 'profile'
  | 'read'
  | 'mute'
  | 'unmute'
  | 'reopen'
  | 'close'
  | 'leave'
  | 'block'
  | 'unblock'

type RowUser = {
  id: string
  name?: string | null
  username?: string | null
  isBannedFromPosting?: boolean | null
}

export function inboxRowActions(props: {
  /** Other members still in the channel, and the ones whose status is 'left'. */
  memberIds: string[]
  leftMemberIds: string[]
  /** The caller's own status, as `get-channel-memberships` sends it. */
  myStatus: string | undefined
  /** The members the row names, as fetched; undefined while that fetch is in flight. */
  otherUsers: RowUser[] | undefined
  /** The members the caller blocked, and the ones who blocked the caller. */
  blockedUserIds: string[]
  blockedByUserIds: string[]
  /** Someone else wrote since the member last opened the conversation (`isUnread`). */
  unread: boolean
  /** When the member's mute of the conversation ends, in ms; 0 or a past time when not muted. */
  mutedUntil: number
  now?: number
}): InboxRowAction[] {
  const {
    memberIds,
    leftMemberIds,
    myStatus,
    otherUsers,
    blockedUserIds,
    blockedByUserIds,
    unread,
    mutedUntil,
    now = Date.now(),
  } = props
  const users = otherUsers ?? []
  // A deleted account keeps its id and loses its name: there is nobody to visit or to block.
  const person = users.length === 1 && users[0].name ? users[0] : undefined
  const blockedByMe = !!person && blockedUserIds.includes(person.id)
  const blocked = !!person && (blockedByMe || blockedByUserIds.includes(person.id))

  const isOneOnOne = memberIds.length + leftMemberIds.length === 1
  const closed = closedBy({memberIds, leftMemberIds, myStatus})
  const closedByMe = closed === 'me' || closed === 'both'
  // Nobody left to hear from: the account is gone (nobody in the room and nobody who left it, or
  // only people without a name), or Compass banned everyone else.
  const accountDeleted =
    memberIds.length + leftMemberIds.length === 0 ||
    (users.length > 0 && users.every((user) => !user.name))
  const allBanned = users.length > 0 && users.every((user) => user.isBannedFromPosting)
  const otherSideGone = accountDeleted || allBanned

  const actions: InboxRowAction[] = []
  // A block hides each from the other, so there is no profile to open on either side of one.
  if (person?.username && !blocked) actions.push('profile')
  if (unread) actions.push('read')
  // The members are what says whether anyone can still write: not offered until they are known.
  if (otherUsers && !otherSideGone && !closedByMe && !blocked)
    actions.push(mutedUntil > now ? 'unmute' : 'mute')
  if (!isOneOnOne) actions.push('leave')
  else if (blocked) {
    // Only the block itself, below.
  } else if (!closedByMe) actions.push('close')
  // The conversation offers Reopen in place of the composer, and a ban takes that place first.
  else if (otherUsers && !otherSideGone) actions.push('reopen')
  if (person) actions.push(blockedByMe ? 'unblock' : 'block')
  return actions
}
