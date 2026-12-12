import {HoldCause, holdReasonOfCause} from 'common/moderation/ban'
import {log} from 'shared/monitoring/log'
import {SupabaseDirectClient} from 'shared/supabase/init'
import {updatePrivateUser, updateUser} from 'shared/supabase/users'

/**
 * Puts an account on the provisional automatic hold and records what tripped it, so the member is
 * told the one thing that happened (`AccountOnHoldNotice`) and not every rule that could have.
 *
 * The cause is written first: the user update is what the member's open pages react to, and the
 * notice should already find the cause when they do. It is only an explanation, so failing to store
 * it must not stop the hold itself.
 *
 * The reason stored is `auto_rate_limit`, except for a hold placed by reports (`holdReasonOfCause`).
 */
export async function placeAutomaticHold(
  pg: SupabaseDirectClient,
  userId: string,
  cause: HoldCause,
) {
  try {
    await updatePrivateUser(pg, userId, {holdCause: cause})
  } catch (e) {
    log.error('Could not record the cause of an automatic hold', {userId, cause, error: String(e)})
  }
  await updateUser(userId, {isBannedFromPosting: true, banReason: holdReasonOfCause(cause)})
}
