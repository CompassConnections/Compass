import {APIHandler} from 'api/helpers/endpoint'
import {APIErrors} from 'common/api/utils'
import {isHoldCause} from 'common/moderation/ban'
import {throwErrorIfNotMod} from 'shared/helpers/auth'
import {createSupabaseDirectClient} from 'shared/supabase/init'
import {getPrivateUser, getUser} from 'shared/utils'

/**
 * Why a member is banned or on hold, for the moderator's bar on their profile
 * (`BannedUserModBar`).
 *
 * The profile carries `banReason` alone, which has three values, and two of them cover very
 * different cases: `under_review` is a hold a moderator placed, a signup from a listed VPN network,
 * members' reports and a photo verification that is waited for. What tells them apart is the cause
 * (`holdCause`), kept in the member's private record, which until now only the member's own client
 * read. A moderator deciding the case read "Held for review by a moderator" for all four.
 *
 * Its own endpoint and not `get-private-user-admin`: that one is for administrators only, returns
 * the email and the signup address, and asks an outside provider about the address each time. This
 * is asked every time a moderator opens a banned profile, and returns nothing but the hold.
 */
export const getBanStatus: APIHandler<'get-ban-status'> = async ({userId}, auth) => {
  await throwErrorIfNotMod(auth.uid)
  const pg = createSupabaseDirectClient()
  const [user, privateUser] = await Promise.all([getUser(userId, pg), getPrivateUser(userId, pg)])
  if (!user) throw APIErrors.notFound('User not found')

  const banned = !!user.isBannedFromPosting
  // A cause left behind by an older release on an account that is no longer held says nothing.
  const holdCause = banned && isHoldCause(privateUser?.holdCause) ? privateUser.holdCause : null
  // Who asked for the photo verification: the one hold a moderator places with a cause.
  const placedById = holdCause === 'photo_verification' ? privateUser?.holdPlacedBy : null
  const placedBy = placedById ? await getUser(placedById, pg) : null

  return {
    banned,
    banReason: banned ? (user.banReason ?? null) : null,
    holdCause,
    holdPlacedBy: placedBy ? {name: placedBy.name, username: placedBy.username} : null,
  }
}
