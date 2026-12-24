import {debug} from 'common/logger'
import {type BanReason} from 'common/moderation/ban'
import * as admin from 'firebase-admin'
import {deleteUserFiles} from 'shared/firebase-utils'
import {rememberBannedEmail} from 'shared/moderation/banned-emails'
import {log} from 'shared/monitoring/log'
import {SupabaseDirectClient, SupabaseTransaction} from 'shared/supabase/init'
import {getPrivateUser} from 'shared/utils'

/**
 * Removes an account for good: its rows, its files and its login (docs/account-deletion.md).
 *
 * The one routine behind every deletion of an account, so that the member who deletes their own
 * (`me/delete`) and the administrator who does it for them (`delete-account-admin`) remove the same
 * things in the same order. What differs between the two, the leaving survey and who may ask, stays
 * with each caller.
 *
 * `alsoInTransaction` runs in the transaction that deletes the `users` row, before the delete: for
 * a record that must exist exactly when the account is gone.
 */
export const removeAccount = async (
  pg: SupabaseDirectClient,
  user: {
    id: string
    username: string
    isBannedFromPosting?: boolean
    banReason?: BanReason | null
  },
  opts: {alsoInTransaction?: (tx: SupabaseTransaction) => Promise<unknown>} = {},
) => {
  const userId = user.id

  // A banned account, or one on hold, deletes itself like any other: that is the member's right.
  // What must not follow is a clean record for the same address, so a fingerprint of it is kept,
  // with the ban, for the next signup to find (shared/moderation/banned-emails.ts). Never the
  // address. Before the delete below, which takes the private row with it, and best-effort like the
  // reason log: an account is not kept against its owner's wish because this failed.
  if (user.isBannedFromPosting) {
    try {
      const email =
        (await getPrivateUser(userId))?.email ?? (await admin.auth().getUser(userId)).email
      const kept = await rememberBannedEmail(pg, email, user.banReason)
      if (!kept) log.warn('A banned account was deleted with no address to remember', {userId})
    } catch (e) {
      log.error('Could not remember the address of a banned account being deleted', {
        userId,
        error: String(e),
      })
    }
  }

  // Remove user data from Supabase
  await pg.tx(async (tx) => {
    await opts.alsoInTransaction?.(tx)
    // An array, so no foreign key can clear it. Counted so the alert can still say that someone it
    // named is gone. In the same transaction so the account cannot go while its id stays behind.
    await tx.none(
      `update search_alert_sends
       set matched_user_ids    = array_remove(matched_user_ids, $1),
           deleted_match_count = deleted_match_count + 1
       where $1 = any (matched_user_ids)`,
      [userId],
    )
    await tx.none('DELETE FROM users WHERE id = $1', [userId])
    // Should cascade delete in other tables
  })

  // Delete user files from Firebase Storage
  await deleteUserFiles(user.username, userId)

  // Remove user from Firebase Auth
  try {
    const auth = admin.auth()
    await auth.deleteUser(userId)
    debug(`Deleted user ${userId} from Firebase Auth and Supabase`)
  } catch (e) {
    console.error('Error deleting user from Firebase Auth:', e)
  }
}
