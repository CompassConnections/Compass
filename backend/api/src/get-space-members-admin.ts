import {type ImpactPath, type SpaceMemberAdmin, type SpaceSlug} from 'common/spaces'
import {throwErrorIfNotAdmin} from 'shared/helpers/auth'
import {createSupabaseDirectClient} from 'shared/supabase/init'

import {type APIHandler} from './helpers/endpoint'

/** Every membership row, removed ones included, for the admin page and the tools on a profile. */
export const getSpaceMembersAdmin: APIHandler<'get-space-members-admin'> = async (
  {space, userId},
  auth,
) => {
  await throwErrorIfNotAdmin(auth.uid)
  const pg = createSupabaseDirectClient()
  const rows = await pg.manyOrNone(
    `select sm.*, u.name, u.username, u.avatar_url, p.diet
     from space_members sm
     join users u on u.id = sm.user_id
     left join profiles p on p.user_id = sm.user_id
     where ($(space) is null or sm.space = $(space))
       and ($(userId) is null or sm.user_id = $(userId))
     order by sm.joined_at desc
     limit 2000`,
    {space: space ?? null, userId: userId ?? null},
  )
  const members: SpaceMemberAdmin[] = rows.map((row) => ({
    userId: row.user_id,
    name: row.name,
    username: row.username,
    avatarUrl: row.avatar_url ?? undefined,
    diet: row.diet,
    space: row.space as SpaceSlug,
    source: row.source,
    joinedAt: new Date(row.joined_at).toISOString(),
    paths: row.paths as ImpactPath[],
    verifiedPaths: row.verified_paths as ImpactPath[],
    verifiedAt: row.verified_at ? new Date(row.verified_at).toISOString() : null,
    verifiedSendersOnly: !!row.verified_senders_only,
    verifiedVia: row.verified_via,
    verificationNote: row.verification_note,
    removedUntil: row.removed_until ? new Date(row.removed_until).toISOString() : null,
  }))
  return {members}
}
