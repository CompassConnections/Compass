import {APIErrors, APIHandler} from 'api/helpers/endpoint'
import {type MessageKind} from 'common/closed-conversations'
import {ReportedConversation, ReportedMessage, ReportPerson} from 'common/reports'
import {throwErrorIfNotAdmin} from 'shared/helpers/auth'
import {log} from 'shared/monitoring/log'
import {createSupabaseDirectClient} from 'shared/supabase/init'
import {getDecryptedMessage} from 'shared/supabase/messages'

type CopyRow = {
  report_id: string
  channel_id: string | number
  anchor_message_id: string | number | null
  created_time: Date
  purged_time: Date | null
  resolved_time: Date | null
  reporter_id: string
  reporter_name: string
  reporter_username: string
  reporter_avatar_url: string | null
  reported_id: string
  reported_name: string
  reported_username: string
  reported_avatar_url: string | null
}

type MessageRow = {
  message_id: string | number
  user_id: string | null
  created_time: Date
  kind: string | null
  ciphertext: string | null
  iv: string | null
  tag: string | null
  is_edited: boolean
  edited_at: Date | null
}

/**
 * The conversation attached to a report, as it stood when the report was made, decrypted for
 * `/admin/reports` (docs/reported-conversations.md).
 *
 * Admins only, not mods. Every call writes a row to `report_conversation_reads` before any message is
 * read, so there is no reading without its log line. A resolved report is refused: the decision is
 * made, and the copy only waits out its 30 days in case the report is reopened.
 */
export const getReportConversation: APIHandler<'get-report-conversation'> = async (
  {reportId},
  auth,
) => {
  await throwErrorIfNotAdmin(auth.uid)

  const pg = createSupabaseDirectClient()
  const copy = await pg.oneOrNone<CopyRow>(
    `select c.report_id,
            c.channel_id,
            c.anchor_message_id,
            c.created_time,
            c.purged_time,
            r.resolved_time,
            reporter.id         as reporter_id,
            reporter.name       as reporter_name,
            reporter.username   as reporter_username,
            reporter.avatar_url as reporter_avatar_url,
            reported.id         as reported_id,
            reported.name       as reported_name,
            reported.username   as reported_username,
            reported.avatar_url as reported_avatar_url
     from report_conversations c
              join reports r on r.content_id = c.report_id
              join users reporter on reporter.id = c.reporter_id
              join users reported on reported.id = c.reported_id
     where c.report_id = $(reportId)`,
    {reportId},
  )

  if (!copy) throw APIErrors.notFound('This report has no conversation attached.')
  if (copy.resolved_time) {
    throw APIErrors.forbidden(
      'This report is resolved, so its conversation can no longer be read. Reopen it first.',
    )
  }
  if (copy.purged_time) throw APIErrors.notFound('The copy of this conversation has been deleted.')

  await pg.none(
    `insert into report_conversation_reads (report_id, admin_id)
     values ($(reportId), $(adminId))`,
    {reportId, adminId: auth.uid},
  )
  log.info('Reported conversation read', {reportId, adminId: auth.uid})

  const rows = await pg.manyOrNone<MessageRow>(
    `select message_id, user_id, created_time, kind, ciphertext, iv, tag, is_edited, edited_at
     from report_conversation_messages
     where report_id = $(reportId)
     order by created_time, message_id`,
    {reportId},
  )

  return {
    reportId: copy.report_id,
    frozenTime: new Date(copy.created_time).valueOf(),
    channelId: Number(copy.channel_id),
    anchorMessageId: copy.anchor_message_id == null ? null : Number(copy.anchor_message_id),
    reporter: toPerson(copy, 'reporter'),
    reported: toPerson(copy, 'reported'),
    messages: rows.map((row) => toReportedMessage(row, reportId)),
  } satisfies ReportedConversation
}

function toPerson(row: CopyRow, who: 'reporter' | 'reported'): ReportPerson {
  return {
    id: row[`${who}_id`],
    name: row[`${who}_name`] ?? row[`${who}_username`],
    username: row[`${who}_username`],
    avatarUrl: row[`${who}_avatar_url`] ?? undefined,
  }
}

function toReportedMessage(row: MessageRow, reportId: string): ReportedMessage {
  let content: ReportedMessage['content'] = null
  // One unreadable row must not hide the rest of the conversation from the admin.
  try {
    if (row.ciphertext && row.iv && row.tag) {
      content = getDecryptedMessage({ciphertext: row.ciphertext, iv: row.iv, tag: row.tag})
    }
  } catch (e) {
    log.error('Could not decrypt a reported message', {reportId, messageId: row.message_id, e})
  }
  return {
    id: Number(row.message_id),
    userId: row.user_id,
    createdTime: new Date(row.created_time).valueOf(),
    content,
    isEdited: !!row.is_edited,
    editedTime: row.edited_at ? new Date(row.edited_at).valueOf() : null,
    kind: (row.kind as MessageKind | null) ?? null,
  }
}
