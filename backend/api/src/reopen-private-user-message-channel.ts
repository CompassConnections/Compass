import {broadcastToAllMembers, getChannelCloseState} from 'api/helpers/closed-conversation'
import {APIErrors, APIHandler} from 'api/helpers/endpoint'
import {createSupabaseDirectClient} from 'shared/supabase/init'

/**
 * Undo your own close of a 1:1 conversation (docs/closed-conversations.md): your status goes back to
 * 'joined'. Only the member who closed can reopen, and only their own side: when both closed, each
 * reopens theirs, and the conversation is writable again once neither has it closed. Lifting the
 * close also lifts the one-way contact rule it put on the other member. Groups cannot be rejoined.
 */
export const reopenPrivateUserMessageChannel: APIHandler<
  'reopen-private-user-message-channel'
> = async ({channelId}, auth) => {
  const pg = createSupabaseDirectClient()
  const state = await getChannelCloseState(pg, channelId, auth.uid)
  if (!state.myStatus) throw APIErrors.forbidden('You are not in this conversation')
  if (!state.isOneOnOne)
    throw APIErrors.forbidden('Only a conversation between two can be reopened')
  if (state.myStatus !== 'left') return {status: 'success', channelId: Number(channelId)}

  await pg.none(
    `update private_user_message_channel_members
     set status = 'joined'
     where channel_id = $1
       and user_id = $2
       and status = 'left'`,
    [channelId, auth.uid],
  )

  // Both members: the other side's composer comes back live.
  await broadcastToAllMembers(pg, channelId)

  return {status: 'success', channelId: Number(channelId)}
}
