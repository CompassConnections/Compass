import {ADMIN_DELETION_REASON} from 'common/deletion'
import {isAdminId} from 'common/envs/constants'
import {removeAccount} from 'shared/delete-account'
import {throwErrorIfNotAdmin} from 'shared/helpers/auth'
import {log} from 'shared/monitoring/log'
import {createSupabaseDirectClient} from 'shared/supabase/init'
import {getUser} from 'shared/utils'

import {APIErrors, type APIHandler} from './helpers/endpoint'

/**
 * An administrator deletes someone else's account, from the admin section of the menu on the
 * member's profile (docs/account-deletion.md): a test account whose login is lost, or a member who
 * asked and cannot sign in to do it themselves.
 *
 * What goes is what goes when a member deletes their own account, through the same routine
 * (`removeAccount`): the `users` row and everything that hangs from it, the files, the login. A
 * banned account leaves the fingerprint of its address behind, as it does when it deletes itself.
 * There is no survey and no testimonial; the row in `deleted_users` says `admin` instead of a
 * member's reason, and is written in the transaction that deletes the account, so the record exists
 * exactly when the account is gone. Which administrator did it is in the log.
 *
 * Refused for two accounts whose loss everyone would notice and nobody could put back: an
 * administrator's, the caller's own included, and the one the store reviewers sign in with
 * (docs/demo-account.md). Each refusal says what to undo first, so it stays possible, in two steps.
 */
export const deleteAccountAdmin: APIHandler<'delete-account-admin'> = async ({userId}, auth) => {
  await throwErrorIfNotAdmin(auth.uid)
  if (isAdminId(userId)) {
    throw APIErrors.forbidden('This is an administrator. Take the account out of adminIds first.')
  }

  const pg = createSupabaseDirectClient()
  const user = await getUser(userId, pg)
  if (!user) throw APIErrors.notFound('There is no account with this id')
  if (user.isDemo) {
    throw APIErrors.forbidden(
      'This is the account the store reviewers sign in with. Clear is_demo on its row first.',
    )
  }

  await removeAccount(pg, user, {
    alsoInTransaction: (tx) =>
      tx.none(
        `insert into deleted_users (username, reason_category) values ($(username), $(category))`,
        {username: user.username, category: ADMIN_DELETION_REASON},
      ),
  })
  log.info('An administrator deleted an account', {
    adminId: auth.uid,
    userId,
    username: user.username,
  })
  return {username: user.username}
}
