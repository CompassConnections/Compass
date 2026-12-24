import {adminDeletionReasonCategory} from 'common/deletion'
import {removeAccount} from 'shared/delete-account'
import {throwErrorIfNotAdmin} from 'shared/helpers/auth'
import {log} from 'shared/monitoring/log'
import {createSupabaseDirectClient} from 'shared/supabase/init'
import {deleteUnfinishedLogin} from 'shared/unfinished-signups'
import {getUser} from 'shared/utils'

import {adminDeletionBlock, findLogin} from './helpers/admin-accounts'
import {APIErrors, type APIHandler} from './helpers/endpoint'

/**
 * An administrator deletes someone else's account, at `/admin/delete-account`
 * (docs/account-deletion.md): a test account whose login is lost, or a member who asked and cannot
 * sign in to do it themselves.
 *
 * What goes is what goes when a member deletes their own account, through the same routine
 * (`removeAccount`): the `users` row and everything that hangs from it, the files, the login. A
 * banned account leaves the fingerprint of its address behind, as it does when it deletes itself.
 * There is no survey and no testimonial; the row in `deleted_users` holds the administrator's
 * reason instead (`admin_<reason>`) and their note, and is written in the transaction that deletes
 * the account, so the record exists exactly when the account is gone.
 *
 * An id that has a Firebase login and no account is a sign-up nobody finished. That is deleted as
 * the sweep deletes one (`deleteUnfinishedLogin`), with the reason `admin` on its ledger row.
 *
 * Refused for an administrator's account and for the store reviewers' (`adminDeletionBlock`).
 */
export const deleteAccountAdmin: APIHandler<'delete-account-admin'> = async (
  {userId, reason, note},
  auth,
) => {
  await throwErrorIfNotAdmin(auth.uid)
  const pg = createSupabaseDirectClient()

  const user = await getUser(userId, pg)
  const blocked = adminDeletionBlock({id: userId, isDemo: user?.isDemo})
  if (blocked) throw APIErrors.forbidden(blocked)

  if (!user) {
    const login = await findLogin({uid: userId})
    if (!login) throw APIErrors.notFound('There is no account and no login with this id')
    await deleteUnfinishedLogin(
      {uid: userId, authCreatedAt: new Date(login.metadata.creationTime), reason: 'admin'},
      pg,
    )
    log.info('An administrator deleted a login without an account', {
      adminId: auth.uid,
      userId,
      reason,
    })
    return {deleted: 'login' as const, username: null}
  }

  await removeAccount(pg, user, {
    alsoInTransaction: (tx) =>
      tx.none(
        `insert into deleted_users (username, reason_category, reason_details)
         values ($(username), $(category), $(note))`,
        {
          username: user.username,
          category: adminDeletionReasonCategory(reason),
          note: note?.trim() || null,
        },
      ),
  })
  log.info('An administrator deleted an account', {
    adminId: auth.uid,
    userId,
    username: user.username,
    reason,
  })
  return {deleted: 'account' as const, username: user.username}
}
