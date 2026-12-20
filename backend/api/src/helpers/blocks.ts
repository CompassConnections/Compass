import {APIErrors, assertCanWrite} from 'api/helpers/endpoint'
import {CLOSED_CONTACT_CODE, CLOSED_CONTACT_MESSAGE} from 'common/closed-conversations'
import {isAdminId} from 'common/envs/constants'
import {VERIFIED_PHOTO_SENDERS_ONLY_CODE} from 'common/photo-verification'
import {SPACE_ONLY_CODE, SPACES, VERIFIED_SENDERS_ONLY_CODE} from 'common/spaces'
import {filterDefined} from 'common/util/array'
import {verifiedPhotoSendersOnlyAmong} from 'shared/photo-verification/senders'
import {canReachUsers, verifiedSendersOnlyAmong} from 'shared/spaces'
import {createSupabaseDirectClient} from 'shared/supabase/init'
import {getPrivateUser, getUser} from 'shared/utils'

/**
 * The guard for every write that reaches another member — a like, a ship, a star, a declared
 * interest: the writer exists and is not banned (`assertCanWrite`), and no block stands between
 * them and anyone the write names (`assertNotBlocked`). Messaging and comments run the same two
 * checks through their own validators; this is the one-liner for the handlers that have nothing
 * else to validate. A blocked member could otherwise keep liking the person who blocked them, and
 * each like notified that person.
 */
export const assertCanInteract = async (userId: string, otherIds: string[]) => {
  const user = await getUser(userId)
  if (!user) throw APIErrors.unauthorized('Your account was not found')
  assertCanWrite(user)
  await assertNotBlocked(userId, otherIds)
}

/**
 * Spaces (docs/spaces.md §6): a member who chose "only my spaces" can be written to only by people
 * who share a space with them, and can write only to those people. For the writes that *open* a
 * contact: a first conversation, a like, a declared interest. It is deliberately not part of
 * `assertCanInteract`, which also guards writes inside a contact that already exists (approving
 * someone you have talked to), and those survive a member going space-only.
 *
 * An administrator is exempt, as with blocks in search: support and moderation have to reach anyone.
 */
export const assertCanReach = async (userId: string, otherIds: string[]) => {
  if (isAdminId(userId)) return
  if (!(await canReachUsers(createSupabaseDirectClient(), userId, otherIds))) {
    throw APIErrors.forbidden('This member is only open to messages from people in their space.', {
      context: SPACE_ONLY_CODE,
    })
  }
}

/**
 * "Only verified members can write to me first" (docs/spaces.md §5.3): a member of a verifiable
 * space may ask that only members verified in it start a conversation with them. For a *new*
 * conversation only, so the caller runs it after looking for one that already exists: the member can
 * write first to someone who is not verified, and that person can then answer.
 *
 * It is not part of `assertCanReach`, which is symmetric and also covers likes and declared
 * interests: this one runs one way, and is about who may send words. An administrator is exempt,
 * as there.
 */
export const assertVerifiedWhereAsked = async (userId: string, otherIds: string[]) => {
  if (isAdminId(userId)) return
  const [asking] = await verifiedSendersOnlyAmong(createSupabaseDirectClient(), userId, otherIds)
  if (asking) {
    throw APIErrors.forbidden(
      `This member only takes first messages from verified members of the ${SPACES[asking.space].name}.`,
      {context: VERIFIED_SENDERS_ONLY_CODE},
    )
  }
}

/**
 * "Only members with a verified main photo can write to me first" (docs/photo-verification.md
 * §5.2). The same shape as `assertVerifiedWhereAsked` above: one way, for a *new* conversation
 * only (the caller runs it after looking for one that already exists), and an administrator is
 * exempt.
 */
export const assertVerifiedPhotoWhereAsked = async (userId: string, otherIds: string[]) => {
  if (isAdminId(userId)) return
  const asking = await verifiedPhotoSendersOnlyAmong(createSupabaseDirectClient(), userId, otherIds)
  if (asking.length) {
    throw APIErrors.forbidden(
      'This member only takes first messages from members whose main photo is verified.',
      {context: VERIFIED_PHOTO_SENDERS_ONLY_CODE},
    )
  }
}

/**
 * Blocking is enforced **symmetrically**: once either side has blocked the other, neither can reach
 * the other. The stored data is one-directional (`blockedUserIds` on the blocker, `blockedByUserIds`
 * on the blocked) but the enforcement is not — a blocker who could still message the person they
 * blocked would be using the block as a one-way mute, which is not what the button promises.
 *
 * `blockedByUserIds` is deliberately not consulted here. It is a denormalised mirror maintained by
 * `block-user.ts` for cheap client-side checks; the authoritative fact is the blocker's own
 * `blockedUserIds`, so reading that on both users cannot go stale relative to itself.
 */
export const isBlockedBetween = async (userId: string, otherIds: string[]) => {
  const ids = otherIds.filter((id) => id !== userId)
  if (!ids.length) return false

  const [self, others] = await Promise.all([
    getPrivateUser(userId),
    Promise.all(ids.map((id) => getPrivateUser(id))).then(filterDefined),
  ])

  const iBlockedThem = (self?.blockedUserIds ?? []).some((id) => ids.includes(id))
  const theyBlockedMe = others.some((u) => (u.blockedUserIds ?? []).includes(userId))

  return iBlockedThem || theyBlockedMe
}

/** `isBlockedBetween`, as a guard. The message is deliberately vague about which way the block runs. */
export const assertNotBlocked = async (userId: string, otherIds: string[]) => {
  if (await isBlockedBetween(userId, otherIds)) {
    throw APIErrors.forbidden('You can no longer interact with this person')
  }
}

/**
 * The members among `otherIds` who closed a 1:1 conversation with `userId`
 * (docs/closed-conversations.md): a two-member channel holding both, where the other's status is
 * 'left'. One query, by member, on `private_user_message_channel_members_user_id_idx`.
 */
export const closedOnBy = async (userId: string, otherIds: string[]): Promise<string[]> => {
  const ids = otherIds.filter((id) => id !== userId)
  if (!ids.length) return []
  return createSupabaseDirectClient().map<string>(
    `select distinct closer.user_id
     from private_user_message_channel_members closer
              join private_user_message_channel_members me
                   on me.channel_id = closer.channel_id and me.user_id = $1
     where closer.user_id = any ($2)
       and closer.status = 'left'
       and (select count(*)
            from private_user_message_channel_members m
            where m.channel_id = closer.channel_id) = 2`,
    [userId, ids],
    (r) => r.user_id,
  )
}

/**
 * "Cannot contact again", one way: while A has closed a 1:1 conversation with B, B cannot reach A by
 * any write that reaches or notifies A — a new conversation, a like, a declared interest, an
 * endorsement, a reply to A's comment, a ship naming A, a circle addition. Unlike a block it runs one
 * way only (A may still act towards B), hides nothing (profiles and search stay as they were), and
 * reopening the conversation lifts it. Staff are treated as the block guards treat them: not exempt.
 */
export const assertNotClosedOn = async (userId: string, otherIds: string[]) => {
  if ((await closedOnBy(userId, otherIds)).length) {
    throw APIErrors.forbidden(CLOSED_CONTACT_MESSAGE, {context: CLOSED_CONTACT_CODE})
  }
}
