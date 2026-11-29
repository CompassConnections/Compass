import {SPACES} from 'common/spaces'
import {getSpaceMemberships} from 'shared/spaces'
import {createSupabaseDirectClient} from 'shared/supabase/init'

import {APIErrors, type APIHandler} from './helpers/endpoint'
import {normalizePaths} from './helpers/spaces'

/** A member of the Impact space changing how they say they act on it. Verified paths are untouched. */
export const updateSpacePaths: APIHandler<'update-space-paths'> = async ({space, paths}, auth) => {
  if (!SPACES[space].hasPaths) throw APIErrors.badRequest('This space has no paths')
  const pg = createSupabaseDirectClient()
  const updated = await pg.result(
    `update space_members set paths = $(paths)
     where user_id = $(userId) and space = $(space) and removed_until is null`,
    {userId: auth.uid, space, paths: normalizePaths(paths)},
  )
  if (!updated.rowCount) throw APIErrors.forbidden('You are not in this space')
  const membership = (await getSpaceMemberships(pg, auth.uid)).find((m) => m.space === space)
  if (!membership) throw APIErrors.internalServerError('Could not read the membership back')
  return {membership}
}
