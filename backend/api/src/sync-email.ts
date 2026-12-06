import * as admin from 'firebase-admin'
import {createSupabaseDirectClient} from 'shared/supabase/init'
import {updatePrivateUser} from 'shared/supabase/users'
import {getPrivateUser} from 'shared/utils'

import {APIErrors, APIHandler} from './helpers/endpoint'

/**
 * Copies the member's sign-in email from Firebase into `private_users`.
 *
 * The settings page changes the address at Firebase, from the browser. Every email Compass sends
 * itself (messages, search alerts, the rest) goes to the copy in `private_users`, written once at
 * sign-up, so without this a member who changed address kept getting them at the old one.
 *
 * The address is read from Firebase, never taken from the request: the browser only says "look
 * again".
 */
export const syncEmail: APIHandler<'me/sync-email'> = async (_, auth) => {
  const {email} = await admin.auth().getUser(auth.uid)
  if (!email) throw APIErrors.badRequest('No email on this account')

  const pg = createSupabaseDirectClient()
  const privateUser = await getPrivateUser(auth.uid, pg)
  if (!privateUser) throw APIErrors.notFound('Account not found')
  if (privateUser.email === email) return

  await updatePrivateUser(pg, auth.uid, {email})
}
