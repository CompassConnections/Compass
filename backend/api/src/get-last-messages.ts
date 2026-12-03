import {ChatMessage} from 'common/chat-message'
import {createSupabaseDirectClient} from 'shared/supabase/init'
import {convertPrivateChatMessage} from 'shared/supabase/messages'

import {APIHandler} from './helpers/endpoint'

export const getLastMessages: APIHandler<'get-last-messages'> = async (props, auth) => {
  const pg = createSupabaseDirectClient()
  const {channelIds} = props

  const messages = await pg.map(
    `select distinct on (channel_id) channel_id, id, user_id, created_time, visibility, kind, ciphertext, iv, tag
     from private_user_messages
     where visibility != 'system_status'
       -- 1:1 conversations the member closed too: they are listed under Closed conversations
       -- (docs/closed-conversations.md). An older client only reads the channels it lists.
       and channel_id in (
       select pumcm.channel_id from private_user_message_channel_members pumcm
       where pumcm.user_id = $1
         and (not pumcm.status = 'left'
           or (select count(*)
               from private_user_message_channel_members m
               where m.channel_id = pumcm.channel_id) = 2)
     )
       ${channelIds ? 'and channel_id = any ($2)' : ''}
     order by channel_id, created_time desc
    `,
    [auth.uid, channelIds],
    convertPrivateChatMessage,
  )

  // Required to parse to number? If so, should prob create a helper to reuse in other places?
  return messages.reduce(
    (acc, msg) => {
      acc[Number(msg.channelId)] = msg
      return acc
    },
    {} as Record<number, ChatMessage>,
  )
}
