import {isAdminId} from 'common/envs/constants'
import * as admin from 'firebase-admin'

/**
 * The Firebase login with this uid or this address, null when there is none.
 *
 * An id or an address typed by hand at `/admin/delete-account` can be one Firebase will not even
 * look up (too long, not an address): that is "no login" as well, not an error.
 */
export const findLogin = async (by: {uid: string} | {email: string}) => {
  try {
    return 'uid' in by
      ? await admin.auth().getUser(by.uid)
      : await admin.auth().getUserByEmail(by.email)
  } catch (e: any) {
    const code = e?.code
    if (
      code === 'auth/user-not-found' ||
      code === 'auth/invalid-uid' ||
      code === 'auth/invalid-email'
    )
      return null
    throw e
  }
}

/**
 * Why an account is not deleted from `/admin/delete-account`, null when it may be.
 *
 * Two accounts whose loss would be noticed by everyone and could not be put back: an
 * administrator's, the caller's own included, and the one the store reviewers sign in with
 * (docs/demo-account.md). Each says what to undo first, so it stays possible, in two steps.
 */
export const adminDeletionBlock = (account: {id: string; isDemo?: boolean}) =>
  isAdminId(account.id)
    ? 'This is an administrator. Take the account out of adminIds first.'
    : account.isDemo
      ? 'This is the account the store reviewers sign in with. Clear is_demo on its row first.'
      : null
