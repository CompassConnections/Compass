import {APIErrors} from 'common/api/utils'
import {REPORTED_CONVERSATION_RETENTION_DAYS} from 'common/reports'
import {log} from 'shared/monitoring/log'
import {SupabaseDirectClient} from 'shared/supabase/init'

/**
 * The conversation a member attaches to a report (docs/reported-conversations.md): who may attach
 * one, the copy made in the report's transaction, and its deletion after resolution.
 */

type ConversationCheck = {
  member_count: number
  reporter_in: boolean
  reported_in: boolean
  message_in: boolean
}

/**
 * Refuses a conversation the reporter may not attach. Both people must be members of the channel,
 * whatever their status (closing a conversation, which sets 'left', is often what comes just before a
 * report), and the channel must be 1:1: a group holds the messages of people who reported nobody.
 * Runs before the transaction, so a refusal writes nothing.
 */
export async function assertReportableConversation(
  pg: SupabaseDirectClient,
  props: {channelId: number; messageId?: number; reporterId: string; reportedId: string},
) {
  const {channelId, messageId, reporterId, reportedId} = props
  const check = await pg.one<ConversationCheck>(
    `select (select count(*)::int
             from private_user_message_channel_members
             where channel_id = $(channelId))                         as member_count,
            exists (select 1
                    from private_user_message_channel_members
                    where channel_id = $(channelId)
                      and user_id = $(reporterId))                     as reporter_in,
            exists (select 1
                    from private_user_message_channel_members
                    where channel_id = $(channelId)
                      and user_id = $(reportedId))                     as reported_in,
            ($(messageId) is null or exists (select 1
                                             from private_user_messages
                                             where id = $(messageId)
                                               and channel_id = $(channelId))) as message_in`,
    {channelId, messageId: messageId ?? null, reporterId, reportedId},
  )

  // The same answer for "no such channel" and "not yours", so the endpoint tells nobody which
  // channels exist.
  if (!check.reporter_in) {
    throw APIErrors.forbidden('You can only attach a conversation you are part of.')
  }
  if (!check.reported_in) {
    throw APIErrors.badRequest('The person you report is not in this conversation.')
  }
  if (check.member_count !== 2) {
    throw APIErrors.badRequest(
      'Only a conversation between two people can be attached to a report.',
    )
  }
  if (!check.message_in) {
    throw APIErrors.badRequest('That message is not in this conversation.')
  }
}

/**
 * Copies the thread as it stands into `report_conversation_messages`, in the caller's transaction,
 * so it commits with the report or not at all. The rows are copied as stored, still encrypted: the
 * copy is decrypted only when an admin opens it. One `insert ... select`, so the copy is one snapshot
 * of the channel: a message sent after this statement is not in it, and one deleted or edited
 * afterwards is still in it as it was.
 *
 * System notices are left out, as `get-channel-messages` leaves them out for the members: the copy is
 * the conversation they read. Returns how many messages were copied.
 */
export async function freezeConversation(
  tx: SupabaseDirectClient,
  props: {
    reportId: string
    channelId: number
    reporterId: string
    reportedId: string
    anchorMessageId?: number
  },
) {
  const {reportId, channelId, reporterId, reportedId, anchorMessageId} = props
  await tx.none(
    `insert into report_conversations (report_id, channel_id, reporter_id, reported_id, anchor_message_id)
     values ($(reportId), $(channelId), $(reporterId), $(reportedId), $(anchorMessageId))`,
    {reportId, channelId, reporterId, reportedId, anchorMessageId: anchorMessageId ?? null},
  )
  const {count} = await tx.one<{count: number}>(
    `with copied as (
       insert into report_conversation_messages
         (report_id, message_id, user_id, created_time, visibility, kind, ciphertext, iv, tag,
          is_edited, edited_at)
       select $(reportId), m.id, m.user_id, m.created_time, m.visibility, m.kind, m.ciphertext, m.iv,
              m.tag, coalesce(m.is_edited, false), m.edited_at
       from private_user_messages m
       where m.channel_id = $(channelId)
         and m.visibility <> 'system_status'
       returning 1)
     select count(*)::int as count
     from copied`,
    {reportId, channelId},
  )
  await tx.none(
    `update report_conversations
     set message_count = $(count)
     where report_id = $(reportId)`,
    {reportId, count},
  )
  return count
}

/**
 * Deletes the copied messages of every report resolved more than
 * `REPORTED_CONVERSATION_RETENTION_DAYS` ago, and marks the copy as purged so the list still shows
 * that a conversation was attached. The report, its resolution and the read log stay. Run daily by
 * the scheduler (`/internal/purge-reported-conversations`, and inside the daily search job), and
 * safe to run any number of times.
 */
export async function purgeResolvedReportedConversations(pg: SupabaseDirectClient) {
  const purged = await pg.tx(async (tx) => {
    const due = await tx.map(
      `select c.report_id
       from report_conversations c
                join reports r on r.content_id = c.report_id
       where c.purged_time is null
         and r.resolved_time is not null
         and r.resolved_time < now() - make_interval(days => $(days))`,
      {days: REPORTED_CONVERSATION_RETENTION_DAYS},
      (row: {report_id: string}) => row.report_id,
    )
    if (due.length === 0) return 0
    await tx.none(`delete from report_conversation_messages where report_id in ($(due:csv))`, {
      due,
    })
    await tx.none(
      `update report_conversations
       set purged_time = now()
       where report_id in ($(due:csv))`,
      {due},
    )
    return due.length
  })
  if (purged > 0) log.info('Deleted the copies of resolved reported conversations', {purged})
  return purged
}
