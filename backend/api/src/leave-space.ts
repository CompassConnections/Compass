import {SPACE_EXIT_CHOICE_CODE} from 'common/spaces'
import {removeSpaceMember} from 'shared/spaces'
import {createSupabaseDirectClient} from 'shared/supabase/init'

import {APIErrors, type APIHandler} from './helpers/endpoint'
import {dropPendingVerification} from './helpers/spaces'

/**
 * Leaving is always possible and takes effect at once (docs/spaces.md §3). The one case that needs
 * an answer first: a member who chose "only my spaces" leaving their last space would otherwise
 * become findable by everyone without having said so.
 */
export const leaveSpace: APIHandler<'leave-space'> = async ({space, exit}, auth) => {
  const pg = createSupabaseDirectClient()
  const left = await pg.tx((tx) => removeSpaceMember(tx, {userId: auth.uid, space, exit}))
  if (!left) {
    throw APIErrors.badRequest('Choose what happens to your profile when you leave this space', {
      context: SPACE_EXIT_CHOICE_CODE,
    })
  }
  await dropPendingVerification(pg, auth.uid, space)
  return {status: 'success' as const}
}
