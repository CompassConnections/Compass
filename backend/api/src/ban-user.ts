import {APIErrors, APIHandler} from 'api/helpers/endpoint'
import {isAdminId} from 'common/envs/constants'
import {trackPublicEvent} from 'shared/analytics'
import {throwErrorIfNotMod} from 'shared/helpers/auth'
import {forgetBannedEmail} from 'shared/moderation/banned-emails'
import {addBannedNetworksOf, removeBannedNetworksOf} from 'shared/moderation/banned-networks'
import {createSupabaseDirectClient} from 'shared/supabase/init'
import {updatePrivateUser, updateUser} from 'shared/supabase/users'
import {getPrivateUser, log} from 'shared/utils'

export const banUser: APIHandler<'ban-user'> = async (body, auth) => {
  const {userId, unban, reason} = body
  await throwErrorIfNotMod(auth.uid)
  if (isAdminId(userId)) throw APIErrors.forbidden('Cannot ban admin')
  // The reason is what the banned member is shown, so it defaults to the provisional hold: telling
  // someone their account is permanently closed has to be a deliberate choice, never a default.
  const banReason = unban ? null : (reason ?? 'under_review')
  await trackPublicEvent(auth.uid, 'ban user', {
    userId,
    reason: banReason,
  })
  await updateUser(userId, {isBannedFromPosting: !unban, banReason})
  log('updated user')
  // A confirmed abuser's signup IP and device are blocked for new signups; anything short of that
  // (unban, or downgraded back to a provisional hold) takes them off the list again.
  const pg = createSupabaseDirectClient()
  // Whatever tripped an automatic hold no longer describes the account once a moderator has decided:
  // lifted, or replaced by their own reason. Left in place, the next hold's notice could name it.
  // The time of the decision is kept beside it: reports made before it have been read, so they
  // do not count towards a new automatic hold (`countingReporters`, helpers/report-holds.ts).
  // A standing request for a verified main photo ends here too (docs/photo-verification.md §5.1):
  // the moderator has decided, and a later change of photos must not hold the account again.
  try {
    await updatePrivateUser(pg, userId, {
      holdCause: null,
      holdPlacedBy: null,
      photoVerificationRequiredBy: null,
      holdReviewedTime: Date.now(),
    })
  } catch (e) {
    log.error('Could not clear the hold cause', {userId, error: String(e)})
  }
  if (banReason === 'confirmed_abuse') await addBannedNetworksOf(pg, userId)
  else await removeBannedNetworksOf(pg, userId)
  // An account that signed up with the address of a deleted banned account starts under that ban
  // (shared/moderation/banned-emails.ts). Lifting it here clears the address too, or the same
  // person would be held again the next time they deleted their account and came back.
  if (unban) {
    try {
      await forgetBannedEmail(pg, (await getPrivateUser(userId))?.email)
    } catch (e) {
      log.error('Could not clear the banned address of an unbanned account', {
        userId,
        error: String(e),
      })
    }
  }
}
