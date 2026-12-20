import {randomUUID} from 'node:crypto'

import {WEB_URL} from 'common/envs/constants'
import {isPermanentBan} from 'common/moderation/ban'
import {
  MAX_PHOTO_VERIFICATION_ATTEMPTS_PER_DAY,
  PHOTO_VERIFICATION_PATH,
} from 'common/photo-verification'
import {isOwnImageUrl} from 'common/util/image-url'
import {log} from 'shared/monitoring/log'
import {DIDIT_MAX_PORTRAIT_BYTES} from 'shared/photo-verification/didit'
import {fetchProfilePhoto} from 'shared/photo-verification/photos'
import {
  getPhotoVerificationProvider,
  photoVerificationConfigured,
} from 'shared/photo-verification/provider'
import {createSupabaseDirectClient} from 'shared/supabase/init'
import {getPrivateUser, getUser} from 'shared/utils'

import {APIErrors, type APIHandler} from './helpers/endpoint'
import {countAttemptsToday} from './helpers/photo-verification'

/**
 * Starts a selfie check (docs/photo-verification.md): opens a session at the provider with the
 * member's main photo as the face to match, and returns the provider's page, where the member
 * takes the selfie. The result is read later, by the webhook or by `get-photo-verification`.
 *
 * An account on hold can call it: for one that a moderator asked to verify, this is the way out.
 * The provider is told nothing about the member: the photo, and an id made up for the session.
 */
export const startPhotoVerification: APIHandler<'start-photo-verification'> = async (
  _props,
  auth,
) => {
  if (!photoVerificationConfigured()) {
    throw APIErrors.serviceUnavailable('Photo verification is not available yet')
  }
  const pg = createSupabaseDirectClient()
  const user = await getUser(auth.uid, pg)
  if (!user) throw APIErrors.unauthorized('Your account was not found')
  // A closed account has nothing to verify, and each check is paid for.
  if (user.isBannedFromPosting && (isPermanentBan(user.banReason) || !user.banReason)) {
    throw APIErrors.forbidden('This account cannot verify its photos')
  }

  const profile = await pg.oneOrNone<{pinned_url: string | null}>(
    `select pinned_url from profiles where user_id = $(userId)`,
    {userId: auth.uid},
  )
  const photoUrl = profile?.pinned_url
  if (!photoUrl || !isOwnImageUrl(photoUrl)) {
    throw APIErrors.badRequest('Add a main photo to your profile first')
  }

  if ((await countAttemptsToday(pg, auth.uid)) >= MAX_PHOTO_VERIFICATION_ATTEMPTS_PER_DAY) {
    throw APIErrors.rateLimitExceeded(
      `You can try ${MAX_PHOTO_VERIFICATION_ATTEMPTS_PER_DAY} times in 24 hours. Try again tomorrow.`,
    )
  }

  const reference = await fetchProfilePhoto(photoUrl, DIDIT_MAX_PORTRAIT_BYTES)
  if (!reference) {
    throw APIErrors.badRequest('We could not read your main photo. Try uploading it again.')
  }

  const provider = getPhotoVerificationProvider()
  const privateUser = await getPrivateUser(auth.uid, pg)
  let session
  try {
    session = await provider.createSession({
      reference,
      vendorData: randomUUID(),
      callbackUrl: `${WEB_URL}${PHOTO_VERIFICATION_PATH}`,
      language: privateUser?.locale,
    })
  } catch (e) {
    log.error('Could not start a photo verification', {userId: auth.uid, error: String(e)})
    throw APIErrors.serviceUnavailable('The verification service did not answer. Try again later.')
  }

  await pg.none(
    `insert into photo_verifications (user_id, provider, provider_session_id, photo_url, required_by)
     values ($(userId), $(provider), $(sessionId), $(photoUrl), $(requiredBy))`,
    {
      userId: auth.uid,
      provider: provider.name,
      sessionId: session.sessionId,
      photoUrl,
      // The moderator who asked for it, when one did.
      requiredBy:
        privateUser?.holdCause === 'photo_verification' ? (privateUser.holdPlacedBy ?? null) : null,
    },
  )

  return {url: session.url}
}
