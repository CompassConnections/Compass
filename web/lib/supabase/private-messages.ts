import {run} from 'common/supabase/utils'
import {api} from 'web/lib/api'
import {db} from 'web/lib/supabase/db'

// NOTE: must be authorized (useIsAuthorized) to use this function
// With the 1:1 conversations the member closed, which the inbox lists under Closed conversations
// (docs/closed-conversations.md).
export const getSortedChatMessageChannels = async (limit: number, channelId?: number) => {
  return await api('get-channel-memberships', {limit, channelId, includeClosed: true})
}

export type PrivateMessageMembership = {
  user_id: string
  channel_id: number
}

// NOTE: must be authorized (useIsAuthorized) to use this function
export const getTotalChatMessages = async (channelId: number) => {
  const q = db
    .from('private_user_messages')
    .select('*', {head: true, count: 'exact'})
    .eq('channel_id', channelId)
  const {count} = await run(q)
  return count
}
