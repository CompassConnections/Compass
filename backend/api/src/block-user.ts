import {createSupabaseDirectClient} from 'shared/supabase/init'
import {updatePrivateUser} from 'shared/supabase/users'
import {FieldVal} from 'shared/supabase/utils'
import {broadcastUpdatedPrivateUser} from 'shared/websockets/helpers'

import {APIErrors, APIHandler} from './helpers/endpoint'

/**
 * Tells both members' browsers to read their own record again, once the block is committed.
 *
 * `updatePrivateUser` already broadcasts, but from inside the transaction: a browser that refetches
 * on that message can be answered before the commit, with the lists as they were. The profile page,
 * the inbox and the conversation then went on showing the state before the block or the unblock
 * until the page was reloaded.
 */
const broadcastBlockChange = (userId: string, otherId: string) => {
  broadcastUpdatedPrivateUser(userId)
  broadcastUpdatedPrivateUser(otherId)
}

export const blockUser: APIHandler<'user/by-id/:id/block'> = async ({id}, auth) => {
  if (auth.uid === id) throw APIErrors.badRequest('You cannot block yourself')

  const pg = createSupabaseDirectClient()
  await pg.tx(async (tx) => {
    await updatePrivateUser(tx, auth.uid, {
      blockedUserIds: FieldVal.arrayConcat(id),
    })
    await updatePrivateUser(tx, id, {
      blockedByUserIds: FieldVal.arrayConcat(auth.uid),
    })
    // A block ends any approval between the two, in both directions, pending requests included
    // (docs/profile-visibility.md). Deleted rather than suspended: unblocking later should not
    // quietly hand back access to the fields kept for approved people.
    await tx.none(
      `delete from profile_access
       where (owner_id = $1 and viewer_id = $2) or (owner_id = $2 and viewer_id = $1)`,
      [auth.uid, id],
    )
  })
  broadcastBlockChange(auth.uid, id)
}

export const unblockUser: APIHandler<'user/by-id/:id/unblock'> = async ({id}, auth) => {
  const pg = createSupabaseDirectClient()
  await pg.tx(async (tx) => {
    await updatePrivateUser(tx, auth.uid, {
      blockedUserIds: FieldVal.arrayRemove(id),
    })
    await updatePrivateUser(tx, id, {
      blockedByUserIds: FieldVal.arrayRemove(auth.uid),
    })
  })
  broadcastBlockChange(auth.uid, id)
}
