import {deleteBlock, insertBlock} from 'shared/supabase/blocks'
import {createSupabaseDirectClient, SupabaseTransaction} from 'shared/supabase/init'
import {FieldVal, updateData} from 'shared/supabase/utils'
import {broadcastUpdatedPrivateUser} from 'shared/websockets/helpers'

import {APIErrors, APIHandler} from './helpers/endpoint'

/**
 * Tells both members' browsers to read their own record again, once the block is committed.
 *
 * `updatePrivateUser` already broadcasts, but from inside the transaction: a browser that refetches
 * on that message can be answered before the commit, with the lists as they were. The profile page,
 * the inbox and the conversation then went on showing the state before the block or the unblock
 * until the page was reloaded.
 *
 * So the two rows are written with `updateData`, which does not broadcast, and this is the only
 * message a block or an unblock sends: one per member, and none at all when the call changed nothing.
 *
 * The message carries nothing. Each browser answers it by asking for `me/private` again, which
 * reads the two lists from `user_blocks`.
 */
const broadcastBlockChange = (userId: string, otherId: string) => {
  broadcastUpdatedPrivateUser(userId)
  broadcastUpdatedPrivateUser(otherId)
}

/**
 * Where the two members stand before a block or an unblock, read inside the transaction.
 *
 * Whether the block exists is read from `user_blocks`, one row per block (docs/blocks.md).
 *
 * Both members' records are locked (`for update`), so two calls from the same member wait for each
 * other and the second one sees what the first one wrote. They are locked in the order of their ids,
 * whoever calls: two members blocking each other at the same moment would otherwise each hold their
 * own row and wait for the other's, since each call still writes both records (see `blockUser`).
 * `undefined` when the caller has no record: a Firebase login that never finished signing up.
 */
const readBlockState = async (tx: SupabaseTransaction, userId: string, otherId: string) => {
  const rows = await tx.manyOrNone<{id: string; blocked: boolean}>(
    `select id,
            exists (select 1 from user_blocks
                    where blocker_id = $(userId) and blocked_id = $(otherId)) as blocked
     from private_users
     where id in ($(userId), $(otherId))
     order by id
     for update`,
    {userId, otherId},
  )
  const own = rows.find((row) => row.id === userId)
  if (!own) return undefined
  return {blocked: own.blocked, targetExists: rows.some((row) => row.id === otherId)}
}

/**
 * Blocks a member. Calling it again for someone already blocked answers the same way and does
 * nothing: no write, no message to either browser. It used to append the caller's id to the other
 * member's record on every call, with no limit on calls, so a loop could grow that record without
 * end and make the other member's browser refetch it each time.
 *
 * The block is one row of `user_blocks`, which is what every reader goes by. The two lists in
 * `private_users.data` are still written beside it, as sets, for one reason: an API release from
 * before the table reads them, and one of those runs next to this one while a deploy rolls out, and
 * again if this release is rolled back. Stop writing them, and drop them with the trigger that
 * copies them into the table, once that can no longer happen (docs/blocks.md, "What is left").
 */
export const blockUser: APIHandler<'user/by-id/:id/block'> = async ({id}, auth) => {
  if (auth.uid === id) throw APIErrors.badRequest('You cannot block yourself')

  const pg = createSupabaseDirectClient()
  const changed = await pg.tx(async (tx) => {
    const state = await readBlockState(tx, auth.uid, id)
    if (!state) throw APIErrors.unauthorized('Your account was not found')
    if (!state.targetExists) throw APIErrors.notFound('User not found')
    if (state.blocked) return false

    await insertBlock(tx, auth.uid, id)
    await updateData(tx, 'private_users', 'id', {
      id: auth.uid,
      blockedUserIds: FieldVal.arrayUnion(id),
    })
    await updateData(tx, 'private_users', 'id', {
      id,
      blockedByUserIds: FieldVal.arrayUnion(auth.uid),
    })
    // A block ends any approval between the two, in both directions, pending requests included
    // (docs/profile-visibility.md). Deleted rather than suspended: unblocking later should not
    // quietly hand back access to the fields kept for approved people.
    await tx.none(
      `delete from profile_access
       where (owner_id = $1 and viewer_id = $2) or (owner_id = $2 and viewer_id = $1)`,
      [auth.uid, id],
    )
    return true
  })
  if (changed) broadcastBlockChange(auth.uid, id)
}

/**
 * Takes a block back. Like `blockUser`, it does nothing when there is nothing to change, and it
 * writes the two lists for the same reason. A member who deleted their account needs no unblock:
 * their rows of `user_blocks` went with the account.
 */
export const unblockUser: APIHandler<'user/by-id/:id/unblock'> = async ({id}, auth) => {
  const pg = createSupabaseDirectClient()
  const changed = await pg.tx(async (tx) => {
    const state = await readBlockState(tx, auth.uid, id)
    if (!state) throw APIErrors.unauthorized('Your account was not found')
    if (!state.blocked) return false

    await deleteBlock(tx, auth.uid, id)
    await updateData(tx, 'private_users', 'id', {
      id: auth.uid,
      blockedUserIds: FieldVal.arrayRemove(id),
    })
    if (state.targetExists) {
      await updateData(tx, 'private_users', 'id', {
        id,
        blockedByUserIds: FieldVal.arrayRemove(auth.uid),
      })
    }
    return true
  })
  if (changed) broadcastBlockChange(auth.uid, id)
}
