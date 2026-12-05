import {type VoteComment} from 'common/comment'
import {type User} from 'common/user'

import {broadcast, broadcastMulti} from './server'

export function broadcastUpdatedPrivateUser(userId: string) {
  // don't send private user info because it's private and anyone can listen
  broadcast(`private-user/${userId}`, {})
}

export function broadcastUpdatedUser(user: Partial<User> & {id: string}) {
  broadcast(`user/${user.id}`, {user})
}

// Carries no comment on purpose: this topic is open to anyone, while who may read a profile's comments
// depends on the viewer. Subscribers refetch, and `get-profile-comments` applies those rules.
export function broadcastProfileCommentsChanged(onUserId: string) {
  broadcast(`user/${onUserId}/comment`, {})
}

/**
 * Something in the forum changed: a thread or a reply was posted, edited, deleted, hidden, locked or
 * moved (docs/forum.md §1). Open tabs of `/forum` and of a thread refetch what they show through the
 * authed endpoints, which apply the space wall, the hidden rule and the ban.
 *
 * One topic for the whole forum and an empty payload, on purpose: a thread id, a category or a topic
 * per thread would tell a member outside a space that a thread they cannot see exists and is active.
 * Only a signed-in connection may listen (`topics.ts`); with topic auth switched off, a stranger
 * would learn only that something in the forum changed.
 */
export function broadcastForumChanged() {
  broadcast('forum', {})
}

export function broadcastUpdatedVoteComment(comment: VoteComment) {
  broadcast(`vote/${comment.voteId}/comment`, {comment})
}

export function broadcastTyping(channelId: number, userId: string, toUserIds: string[]) {
  broadcastMulti(
    toUserIds.map((id) => `private-user-messages/${id}/typing`),
    {channelId, userId},
  )
}
