import {APIErrors, type APIHandler} from 'api/helpers/endpoint'
import {openerGoesToModel} from 'api/helpers/first-message'
import {isStaff, ownProfileGateIssues} from 'api/helpers/profile-gate'
import {createSupabaseDirectClient} from 'shared/supabase/init'
import {getUser} from 'shared/utils'

/**
 * Whether the caller may start a conversation yet, and if not, what their own profile is missing.
 * The composer asks this the moment it opens, so a member whose profile is not written yet is sent
 * to fix it before writing a message — not after. The same check runs again, server-side, when the
 * conversation is actually created (`create-private-user-message-channel.ts`); this is the preview.
 *
 * With a `recipientId` it also says whether a first message to that member will be read by the AI
 * model: the composer shows the "AI" mark only then (docs/first-messages.md, "The receiver's switch").
 */
export const getProfileGate: APIHandler<'get-profile-gate'> = async ({recipientId}, auth) => {
  const user = await getUser(auth.uid)
  if (!user) throw APIErrors.unauthorized('Your account was not found')
  // Staff skip the first-message rules, and the model with them (`create-private-user-message`).
  if (isStaff(user)) return {issues: null, ...(recipientId ? {aiCheck: false} : {})}
  const pg = createSupabaseDirectClient()
  const [issues, aiCheck] = await Promise.all([
    ownProfileGateIssues(pg, auth.uid),
    recipientId ? openerGoesToModel(pg, recipientId) : undefined,
  ])
  return {issues, ...(aiCheck === undefined ? {} : {aiCheck})}
}
