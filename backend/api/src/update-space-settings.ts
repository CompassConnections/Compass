import {SPACES} from 'common/spaces'
import {getSpaceMemberships} from 'shared/spaces'
import {createSupabaseDirectClient} from 'shared/supabase/init'

import {APIErrors, type APIHandler} from './helpers/endpoint'

/**
 * A member's own settings in a space they are in. One for now: "only verified members can write to
 * me first" (docs/spaces.md §5.3), which only a verifiable space offers, since elsewhere it would
 * ask senders for a badge nobody can have.
 *
 * The member does not have to be verified themselves to ask for it, and it changes nothing about
 * who finds them or whom they can write to.
 */
export const updateSpaceSettings: APIHandler<'update-space-settings'> = async (
  {space, verifiedSendersOnly},
  auth,
) => {
  if (!SPACES[space].verifiable) throw APIErrors.badRequest('This space has no verification')
  const pg = createSupabaseDirectClient()
  const updated = await pg.result(
    `update space_members set verified_senders_only = $(verifiedSendersOnly)
     where user_id = $(userId) and space = $(space) and removed_until is null`,
    {userId: auth.uid, space, verifiedSendersOnly},
  )
  if (!updated.rowCount) throw APIErrors.forbidden('You are not in this space')
  const membership = (await getSpaceMemberships(pg, auth.uid)).find((m) => m.space === space)
  if (!membership) throw APIErrors.internalServerError('Could not read the membership back')
  return {membership}
}
