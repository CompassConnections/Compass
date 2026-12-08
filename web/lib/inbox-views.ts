import {uniq} from 'lodash'

/**
 * Which list of the inbox a conversation is in: the default one, or one of the side lists that
 * replace it (Closed, Banned, Blocked, Deleted, in the inbox menu). Pure, so that the messages page
 * and the unread badge on the messages icon agree: the badge counts the unread conversations of the
 * default list only, the ones the member finds when they open the inbox. An unread message from
 * someone since banned would otherwise keep the badge lit with nothing unread in sight.
 */
export type InboxView = 'all' | 'closed' | 'banned' | 'blocked' | 'deleted'

type InboxUser = {id: string; name?: string | null; isBannedFromPosting?: boolean | null}

/**
 * Who a row names. Falls back to the people who left only when no one else is still here, so the
 * row names who you can still talk to rather than everyone who ever passed through.
 */
export const inboxRowUserIds = (
  memberIds: string[] | undefined,
  leftMemberIds: string[] | undefined,
) => (memberIds?.length ? memberIds : uniq(leftMemberIds ?? []))

export function inboxView(props: {
  /** `inboxRowUserIds` of the conversation. */
  userIds: string[]
  /** Those members as fetched; undefined while that fetch is in flight. */
  otherUsers: InboxUser[] | undefined
  /** Blocked by the member, or blocking them (`isBlocked`). */
  isBlockedUser: (userId: string) => boolean
  /** `isClosedInboxRow` of the conversation (docs/closed-conversations.md). */
  closed: boolean
}): InboxView {
  const {userIds, otherUsers, isBlockedUser, closed} = props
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
  return userIds.length === 0 || (!!otherUsers?.length && otherUsers.every((user) => !user.name))
    ? 'deleted'
    : otherUsers?.length && otherUsers.every((user) => isBlockedUser(user.id))
      ? 'blocked'
      : closed
        ? 'closed'
        : !otherUsers?.length
          ? 'all'
          : otherUsers.every((user) => user.isBannedFromPosting)
            ? 'banned'
            : 'all'
}
