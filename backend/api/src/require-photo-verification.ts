import {isAdminId} from 'common/envs/constants'
import {isPermanentBan} from 'common/moderation/ban'
import {sendPhotoVerificationRequiredEmail} from 'email/functions/helpers'
import {trackPublicEvent} from 'shared/analytics'
import {throwErrorIfNotMod} from 'shared/helpers/auth'
import {placeAutomaticHold} from 'shared/moderation/hold'
import {log} from 'shared/monitoring/log'
import {createSupabaseDirectClient} from 'shared/supabase/init'
import {updatePrivateUser, updateUser} from 'shared/supabase/users'
import {getPrivateUser, getUser} from 'shared/utils'

import {APIErrors, type APIHandler} from './helpers/endpoint'
import {isHeldForPhotoVerification, postToModerators} from './helpers/photo-verification'

/**
 * A moderator asks a member to verify their main photo (docs/photo-verification.md §5.1): the
 * account goes on the provisional hold, with the cause `photo_verification`, until the member
 * passes the selfie check, which lifts it without anyone. Nothing places this hold on an account
 * no moderator asked: the one automatic case is a member who was asked, passed, and then left
 * their main photo unverified (`holdAgainIfMainPhotoUnverified`).
 *
 * The member is told by the notice on their pages and by one email, both with the way to verify.
 * `require: false` takes it back and lifts the hold, if it is still this one.
 */
export const requirePhotoVerification: APIHandler<'require-photo-verification'> = async (
  {userId, require},
  auth,
) => {
  await throwErrorIfNotMod(auth.uid)
  if (isAdminId(userId)) throw APIErrors.forbidden('Cannot hold an admin')
  const pg = createSupabaseDirectClient()
  const user = await getUser(userId, pg)
  if (!user) throw APIErrors.notFound('User not found')

  if (!require) {
    if (!(await isHeldForPhotoVerification(pg, userId))) {
      throw APIErrors.badRequest('This account is not held for photo verification')
    }
    // The request itself ends with the hold: a later change of photos does not bring it back.
    await updatePrivateUser(pg, userId, {
      holdCause: null,
      holdPlacedBy: null,
      photoVerificationRequiredBy: null,
    })
    await updateUser(userId, {isBannedFromPosting: false, banReason: null})
    await trackPublicEvent(auth.uid, 'require photo verification', {userId, require: false})
    await postToModerators(userId, 'taken_back')
    return {success: true as const}
  }

  // A closed account is not asked for anything, and a full lockout (null reason) could not reach
  // the page to verify.
  if (user.isBannedFromPosting && (isPermanentBan(user.banReason) || !user.banReason)) {
    throw APIErrors.badRequest('This account is banned. Lift the ban before asking for a selfie.')
  }

  // Already verified (the moderator may not have noticed the mark): nothing to ask for.
  const verified = await pg.oneOrNone(
    `select 1 from profiles
     where user_id = $(userId) and pinned_url is not null and main_photo_verified_at is not null`,
    {userId},
  )
  if (verified) throw APIErrors.badRequest("This member's main photo is already verified")

  // The moderator has looked at the account: reports made before now have been read
  // (`holdReviewedTime`, as in ban-user). The request stands after the member has passed
  // (`photoVerificationRequiredBy`): see `holdAgainIfMainPhotoUnverified`.
  await updatePrivateUser(pg, userId, {
    holdPlacedBy: auth.uid,
    holdReviewedTime: Date.now(),
    photoVerificationRequiredBy: auth.uid,
  })
  await placeAutomaticHold(pg, userId, 'photo_verification')
  await trackPublicEvent(auth.uid, 'require photo verification', {userId, require: true})

  await postToModerators(userId, 'required')
  try {
    const privateUser = await getPrivateUser(userId, pg)
    if (privateUser) await sendPhotoVerificationRequiredEmail(user, privateUser)
  } catch (e) {
    log.error('Could not email a member about a required photo verification', {
      userId,
      error: String(e),
    })
  }
  return {success: true as const}
}
