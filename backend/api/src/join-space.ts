import {getSpaceMemberships, upsertSpaceMember} from 'shared/spaces'
import {createSupabaseDirectClient} from 'shared/supabase/init'

import {APIErrors, type APIHandler} from './helpers/endpoint'
import {assertCanJoinSpace, normalizePaths} from './helpers/spaces'

/**
 * Joining a space is the member's own act (docs/spaces.md §7.2): from the prompt shown when they
 * become eligible (`invited`), or from settings and /spaces (`self`). It changes nothing about who can
 * find them. Sign-up from a landing page registers the member in `create-user-and-profile` instead.
 */
export const joinSpace: APIHandler<'join-space'> = async ({space, paths, source}, auth) => {
  const pg = createSupabaseDirectClient()
  const picked = normalizePaths(paths)
  await assertCanJoinSpace(pg, {userId: auth.uid, space, paths: picked})
  await upsertSpaceMember(pg, {userId: auth.uid, space, source, paths: picked})

  const membership = (await getSpaceMemberships(pg, auth.uid)).find((m) => m.space === space)
  if (!membership) throw APIErrors.internalServerError('Could not join the space')
  return {membership}
}
