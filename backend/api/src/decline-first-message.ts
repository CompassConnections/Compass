import {MAX_COMMENT_JSON_LENGTH} from 'api/create-comment'
import {assertNotBlocked} from 'api/helpers/blocks'
import {broadcastToAllMembers, getChannelCloseState} from 'api/helpers/closed-conversation'
import {APIErrors, APIHandler, assertCanWrite} from 'api/helpers/endpoint'
import {
  insertPrivateMessage,
  notifyOtherUserInChannelIfInactive,
} from 'api/helpers/private-messages'
import {DECLINE_KIND} from 'common/closed-conversations'
import {isSuspiciousId} from 'common/moderation/suspicious'
import {richTextToString} from 'common/util/parse'
import {track} from 'shared/analytics'
import {log} from 'shared/monitoring/log'
import {createSupabaseDirectClient} from 'shared/supabase/init'
import {getUser} from 'shared/utils'

/**
 * "Not for me" (docs/closed-conversations.md, docs/reply-rates.md §4 B1 and B2): the receiver of a
 * first message answers it with a short no of their own wording and closes the conversation in the
 * same step. The answer is an ordinary message, marked `kind = 'decline'`, so it counts as a reply
 * like any other and can be told apart without reading it.
 *
 * Offered only while the conversation is at its first message, so the server checks the same: a 1:1
 * conversation, the caller an active member who has written nothing yet, the first message the other
 * member's, nobody has closed it, and the caller may write to them (not banned, no block). The message
 * and the close are one transaction, before the response; the notification follows.
 */
export const declineFirstMessage: APIHandler<'decline-first-message'> = async (
  {channelId, content},
  auth,
) => {
  if (JSON.stringify(content).length > MAX_COMMENT_JSON_LENGTH) {
    throw APIErrors.badRequest(`Message JSON should be less than ${MAX_COMMENT_JSON_LENGTH}`)
  }
  if (!richTextToString(content).trim()) {
    throw APIErrors.badRequest('Write a few words before sending')
  }

  const creator = await getUser(auth.uid)
  if (!creator) throw APIErrors.unauthorized('Your account was not found')
  assertCanWrite(creator)
  if (isSuspiciousId(creator.id)) throw APIErrors.forbidden('Suspicious users cannot send messages')

  const pg = createSupabaseDirectClient()
  const state = await getChannelCloseState(pg, channelId, creator.id)
  if (!state.myStatus || state.myStatus === 'left') {
    throw APIErrors.forbidden('You are not in this conversation')
  }
  if (!state.isOneOnOne) {
    throw APIErrors.forbidden('Only a conversation between two can be declined')
  }
  if (state.closedByOther) {
    throw APIErrors.forbidden('This conversation is already closed')
  }
  await assertNotBlocked(creator.id, state.otherIds)

  const {first_user_id: firstUserId, has_written: hasWritten} = await pg.one<{
    first_user_id: string | null
    has_written: boolean
  }>(
    `select (select user_id
             from private_user_messages
             where channel_id = $1
               and visibility != 'system_status'
             order by created_time, id
             limit 1) as first_user_id,
            exists (select 1
                    from private_user_messages
                    where channel_id = $1
                      and user_id = $2
                      and visibility != 'system_status') as has_written`,
    [channelId, creator.id],
  )
  if (!firstUserId || firstUserId === creator.id || hasWritten) {
    throw APIErrors.forbidden('Only a first message you have not answered yet can be declined')
  }

  await pg.tx(async (tx) => {
    await insertPrivateMessage(content, channelId, creator.id, 'private', tx, {kind: DECLINE_KIND})
    await tx.none(
      `update private_user_message_channel_members
       set status = 'left'
       where channel_id = $1
         and user_id = $2`,
      [channelId, creator.id],
    )
  })

  await broadcastToAllMembers(pg, channelId)

  // Fire and forget, as for any message: a push and the email's decline variant.
  void notifyOtherUserInChannelIfInactive(channelId, creator, content, pg, {decline: true}).catch(
    (err) => log.error('Decline notification failed', {channelId, error: String(err)}),
  )

  track(creator.id, 'decline first message', {channelId})

  return {status: 'success' as const, channelId: Number(channelId)}
}
