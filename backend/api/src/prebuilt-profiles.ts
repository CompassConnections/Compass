import {APIHandler} from 'api/helpers/endpoint'
import {PrebuiltProfileView} from 'common/prebuilt-profiles'
import {ProfileWithoutUser} from 'common/profiles/profile'
import {
  copyPrebuiltImages,
  getPrebuiltProfile,
  optionNamesToIds,
  optOutOfPrebuiltProfile,
  PrebuiltProfileRow,
} from 'shared/prebuilt-profiles'
import {createSupabaseDirectClient} from 'shared/supabase/init'

/**
 * The three things a link in the email can do with a draft profile (docs/prebuilt-profiles.md).
 *
 * The token is the only credential: its holder received the email. An unknown token, an expired draft
 * and a claimed one all answer `gone`, so nobody can probe which exist.
 */

const toView = (
  row: PrebuiltProfileRow,
  profile: Partial<ProfileWithoutUser>,
): PrebuiltProfileView => ({
  status: 'ok',
  firstName: row.first_name,
  sourceUrl: row.source_url,
  expiresAt: new Date(row.expires_at),
  profile,
})

export const getPrebuiltProfileEndpoint: APIHandler<'get-prebuilt-profile'> = async ({token}) => {
  const pg = createSupabaseDirectClient()
  const row = await getPrebuiltProfile(pg, token)
  if (!row) return {status: 'gone'}
  return toView(row, await optionNamesToIds(pg, row.profile, {withNames: true}))
}

/**
 * Called by the sign-up form once there is a login. It creates no profile: it hands the fields to the
 * form, where the person reviews them, and `create-user-and-profile` does the rest as for anyone. The
 * draft stays until that has happened (`purgePrebuiltProfiles`), so a sign-up left halfway can be
 * picked up again from the same link.
 */
export const claimPrebuiltProfile: APIHandler<'claim-prebuilt-profile'> = async ({token}, auth) => {
  const pg = createSupabaseDirectClient()
  const row = await getPrebuiltProfile(pg, token)
  if (!row) return {status: 'gone'}
  const profile = await copyPrebuiltImages(row.id, auth.uid, row.profile)
  await pg.none(`update prebuilt_profiles set claimed_by = $(uid) where id = $(id)`, {
    uid: auth.uid,
    id: row.id,
  })
  return toView(row, await optionNamesToIds(pg, profile))
}

export const deletePrebuiltProfileEndpoint: APIHandler<'delete-prebuilt-profile'> = async ({
  token,
}) => {
  const pg = createSupabaseDirectClient()
  const row = await getPrebuiltProfile(pg, token)
  if (!row) return {status: 'gone'}
  await optOutOfPrebuiltProfile(pg, row)
  return {status: 'deleted'}
}
