import {tryCatch} from 'common/util/try-catch'
import {createProfileShipNotification} from 'shared/create-profile-notification'
import {createSupabaseDirectClient} from 'shared/supabase/init'
import {insert} from 'shared/supabase/utils'
import {log} from 'shared/utils'

import {assertCanInteract, assertCanReach, assertNotClosedOn} from './helpers/blocks'
import {APIErrors, APIHandler} from './helpers/endpoint'

export const shipProfiles: APIHandler<'ship-profiles'> = async (props, auth) => {
  const {targetUserId1, targetUserId2, remove} = props
  const creatorId = auth.uid

  const pg = createSupabaseDirectClient()

  // Check if ship already exists or with swapped target IDs
  const existing = await tryCatch(
    pg.oneOrNone<{ship_id: string}>(
      `select ship_id from profile_ships
      where creator_id = $1
      and (
        target1_id = $2 and target2_id = $3
        or target1_id = $3 and target2_id = $2
      )`,
      [creatorId, targetUserId1, targetUserId2],
    ),
  )

  if (existing.error)
    throw APIErrors.internalServerError('Error when checking ship: ' + existing.error.message)

  if (existing.data) {
    if (remove) {
      const {error} = await tryCatch(
        pg.none('delete from profile_ships where ship_id = $1', [existing.data.ship_id]),
      )
      if (error) {
        throw APIErrors.internalServerError('Failed to remove ship: ' + error.message)
      }
    } else {
      log('Ship already exists, do nothing')
    }
    return {status: 'success'}
  }

  // A ship notifies both people named in it, so both must be reachable by the shipper.
  await assertCanInteract(creatorId, [targetUserId1, targetUserId2])
  await assertCanReach(creatorId, [targetUserId1, targetUserId2])
  await assertNotClosedOn(creatorId, [targetUserId1, targetUserId2])

  // Insert the new ship
  const {data, error} = await tryCatch(
    insert(pg, 'profile_ships', {
      creator_id: creatorId,
      target1_id: targetUserId1,
      target2_id: targetUserId2,
    }),
  )

  if (error) {
    throw APIErrors.internalServerError('Failed to create ship: ' + error.message)
  }

  const continuation = async () => {
    await Promise.all([
      createProfileShipNotification(data, data.target1_id),
      createProfileShipNotification(data, data.target2_id),
    ])
  }

  return {
    result: {status: 'success'},
    continue: continuation,
  }
}
