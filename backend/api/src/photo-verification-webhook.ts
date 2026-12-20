import {getPhotoVerificationProvider} from 'shared/photo-verification/provider'
import {createSupabaseDirectClient} from 'shared/supabase/init'

import {type APIHandler} from './helpers/endpoint'
import {getPendingAttemptBySession, settlePhotoVerification} from './helpers/photo-verification'

/**
 * The verification provider's webhook (docs/photo-verification.md).
 *
 * Nothing in the body is believed. It is read for one thing, the id of a session, and only as a
 * cue: if a selfie check of ours is pending under that id, the provider is asked for its decision
 * with our own key, exactly as the member's page does. So the route needs no signature, and a
 * forged call can at most make us ask about a session we opened, which changes nothing we would
 * not have learned anyway. An id we do not know gets the same answer as one we do.
 */
export const photoVerificationWebhook: APIHandler<'photo-verification-webhook'> = async (props) => {
  const pg = createSupabaseDirectClient()
  const attempt = await getPendingAttemptBySession(
    pg,
    getPhotoVerificationProvider().name,
    props.session_id,
  )
  if (attempt) await settlePhotoVerification(pg, attempt)
  return {received: true as const}
}
