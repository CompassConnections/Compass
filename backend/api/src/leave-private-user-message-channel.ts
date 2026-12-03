import {broadcastToAllMembers, getChannelCloseState} from 'api/helpers/closed-conversation'
import {APIErrors, APIHandler} from 'api/helpers/endpoint'
import {insertPrivateMessage, leaveChatContent} from 'api/helpers/private-messages'
import {createSupabaseDirectClient} from 'shared/supabase/init'
import {getUser, log} from 'shared/utils'

/**
 * Leave a group conversation, or close a 1:1 conversation without a word
 * (docs/closed-conversations.md). Both are the member's status set to 'left'; in a 1:1 channel that
 * status is what "closed" means, so the thread stays readable for the member who closed it (under
 * Closed conversations), neither side can write in it until they reopen it, and the other member
 * cannot reach them elsewhere either. The name stays: store builds from before closed conversations
 * call it from "Leave chat".
 *
 * Idempotent: leaving what you already left changes nothing and tells nobody again.
 */
export const leavePrivateUserMessageChannel: APIHandler<
  'leave-private-user-message-channel'
> = async ({channelId}, auth) => {
  const pg = createSupabaseDirectClient()
  const user = await getUser(auth.uid)
  if (!user) throw APIErrors.unauthorized('Your account was not found')

  const state = await getChannelCloseState(pg, channelId, auth.uid)
  if (!state.myStatus) throw APIErrors.forbidden('You are not authorized to post to this channel')
  log('membershipStatus: ' + state.myStatus)
  if (state.myStatus === 'left') return {status: 'success', channelId: Number(channelId)}

  // add message that the user left the channel
  await pg.none(
    `
      update private_user_message_channel_members
        set status = 'left'
        where channel_id=$1 and user_id=$2;
      `,
    [channelId, auth.uid],
  )

  await insertPrivateMessage(leaveChatContent(user.name), channelId, auth.uid, 'system_status', pg)

  // In a 1:1 conversation the other member's composer goes away at once (and the closer's own page
  // switches to its closed state). A group is left as it always was.
  if (state.isOneOnOne) await broadcastToAllMembers(pg, channelId)

  return {status: 'success', channelId: Number(channelId)}
}
