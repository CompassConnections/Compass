import {createSupabaseDirectClient} from 'shared/supabase/init'

import {type APIHandler} from './helpers/endpoint'
import {
  getLatestAttempt,
  getPhotoVerificationState,
  settlePhotoVerification,
} from './helpers/photo-verification'

/**
 * Where the caller stands with photo verification (docs/photo-verification.md), for `/verify-photo`.
 *
 * A selfie check that is still pending is settled here first, by asking the provider: the member
 * lands on the page straight from the provider's, and the webhook may not have come yet (or ever,
 * on a deployment that has none set up).
 */
export const getPhotoVerification: APIHandler<'get-photo-verification'> = async (_props, auth) => {
  const pg = createSupabaseDirectClient()
  const latest = await getLatestAttempt(pg, auth.uid)
  if (latest?.status === 'pending') await settlePhotoVerification(pg, latest)
  return await getPhotoVerificationState(pg, auth.uid)
}
