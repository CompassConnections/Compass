import {APIErrors} from 'api/helpers/endpoint'
import {
  CLOSED_BY_YOU_MESSAGE,
  closedByOtherMessage,
  CONVERSATION_CLOSED_BY_YOU_CODE,
  CONVERSATION_CLOSED_CODE,
} from 'common/closed-conversations'
import {SupabaseDirectClient} from 'shared/supabase/init'
import {broadcast} from 'shared/websockets/server'

/**
 * Closed conversations (docs/closed-conversations.md). A 1:1 channel is one with exactly two member
 * rows, whatever their status. In one, a member whose status is 'left' has closed the conversation;
 * in a group, 'left' is the plain "left the chat" it always was.
 */
export type ChannelCloseState = {
  memberCount: number
  isOneOnOne: boolean
  /** The caller's own status, or null when they are not in the channel at all. */
  myStatus: string | null
  /** The caller closed this 1:1 conversation. Always false in a group. */
  closedByMe: boolean
  /** The other member closed this 1:1 conversation. Always false in a group. */
  closedByOther: boolean
  /** The other member's display name, for the error sentence. */
  otherName: string | null
  otherIds: string[]
}

export async function getChannelCloseState(
  pg: SupabaseDirectClient,
  channelId: number,
  userId: string,
): Promise<ChannelCloseState> {
  const members = await pg.manyOrNone<{user_id: string; status: string; name: string | null}>(
    `select m.user_id, m.status, u.name
     from private_user_message_channel_members m
              left join users u on u.id = m.user_id
     where m.channel_id = $1`,
    [channelId],
  )
  const me = members.find((m) => m.user_id === userId)
  const others = members.filter((m) => m.user_id !== userId)
  const isOneOnOne = members.length === 2
  return {
    memberCount: members.length,
    isOneOnOne,
    myStatus: me?.status ?? null,
    closedByMe: isOneOnOne && me?.status === 'left',
    closedByOther: isOneOnOne && others.some((m) => m.status === 'left'),
    otherName: others[0]?.name ?? null,
    otherIds: others.map((m) => m.user_id),
  }
}

/**
 * The lock: a 1:1 conversation is writable only while neither member has closed it. Every write into
 * a channel goes through this (posting, editing, deleting, reacting, typing), for both members. The
 * sentences are what an old store build, which still shows a composer, puts in front of the member.
 * Groups are never refused here.
 */
export function assertChannelOpen(state: ChannelCloseState) {
  if (state.closedByMe) {
    throw APIErrors.forbidden(CLOSED_BY_YOU_MESSAGE, {context: CONVERSATION_CLOSED_BY_YOU_CODE})
  }
  if (state.closedByOther) {
    throw APIErrors.forbidden(closedByOtherMessage(state.otherName), {
      context: CONVERSATION_CLOSED_CODE,
    })
  }
}

/** `getChannelCloseState` then `assertChannelOpen`, for the handlers that need nothing else. */
export async function assertChannelWritable(
  pg: SupabaseDirectClient,
  channelId: number,
  userId: string,
) {
  const state = await getChannelCloseState(pg, channelId, userId)
  assertChannelOpen(state)
  return state
}

/**
 * Tell every member of the channel, whatever their status, to refetch: closing, declining and
 * reopening change what both sides are shown (the composer comes and goes), and the member who
 * closed has status 'left', which `broadcastPrivateMessages` skips.
 */
export async function broadcastToAllMembers(pg: SupabaseDirectClient, channelId: number) {
  const ids = await pg.map<string>(
    `select user_id from private_user_message_channel_members where channel_id = $1`,
    [channelId],
    (r) => r.user_id,
  )
  ids.forEach((id) => broadcast(`private-user-messages/${id}`, {}))
  return ids
}
