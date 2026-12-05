import {APIHandler} from 'api/helpers/endpoint'
import {forumPostOfReport} from 'common/forum'
import {AdminReport, ReportPerson, REPORTS_PAGE_SIZE} from 'common/reports'
import {throwErrorIfNotAdmin} from 'shared/helpers/auth'
import {createSupabaseDirectClient} from 'shared/supabase/init'

type PersonJson = {id: string; name: string; username: string; avatar_url: string | null} | null

type ReportRow = {
  content_id: string
  created_time: Date | null
  content_type: string
  parent_id: string | null
  parent_type: string | null
  description: string | null
  reporter: PersonJson
  reported: PersonJson
  message_count: number | null
  anchor_message_id: string | number | null
  purged_time: Date | null
  has_conversation: boolean
  resolved_time: Date | null
  resolution_note: string | null
  resolver: PersonJson
  reads: {admin: PersonJson; time: string}[] | null
}

// `$(status)` is null for "all".
const FILTER = `
  ($(status) is null
    or ($(status) = 'open' and r.resolved_time is null)
    or ($(status) = 'resolved' and r.resolved_time is not null))
`

// One member as a JSON object, or null when the account is gone.
const person = (alias: string) => `
  case when ${alias}.id is null then null
       else json_build_object('id', ${alias}.id, 'name', ${alias}.name, 'username', ${alias}.username,
                              'avatar_url', ${alias}.avatar_url) end
`

/**
 * Reports for `/admin/reports`, newest first, with whether a conversation is attached, the
 * resolution and every opening of the conversation.
 *
 * Admins only, not mods, like the conversation itself: the list says whose conversations were read,
 * and when.
 */
export const getReports: APIHandler<'get-reports'> = async (props, auth) => {
  await throwErrorIfNotAdmin(auth.uid)

  const pg = createSupabaseDirectClient()
  const params = {
    status: props.status && props.status !== 'all' ? props.status : null,
    limit: props.limit ?? REPORTS_PAGE_SIZE,
  }

  const [rows, counts] = await Promise.all([
    pg.manyOrNone<ReportRow>(
      `select r.content_id,
              r.created_time,
              r.content_type,
              r.parent_id,
              r.parent_type,
              r.description,
              ${person('reporter')}            as reporter,
              ${person('reported')}            as reported,
              c.message_count,
              c.anchor_message_id,
              c.purged_time,
              c.report_id is not null          as has_conversation,
              r.resolved_time,
              r.resolution_note,
              ${person('resolver')}            as resolver,
              (select json_agg(json_build_object('admin', ${person('reader')}, 'time', l.read_time)
                               order by l.read_time desc)
               from report_conversation_reads l
                        left join users reader on reader.id = l.admin_id
               where l.report_id = r.content_id) as reads
       from reports r
                left join users reporter on reporter.id = r.user_id
                left join users reported on reported.id = r.content_owner_id
                left join users resolver on resolver.id = r.resolved_by
                left join report_conversations c on c.report_id = r.content_id
       where ${FILTER}
       order by r.created_time desc nulls last, r.content_id
       limit $(limit)`,
      params,
    ),
    pg.one<{matching: number; open: number; total: number}>(
      `select (select count(*)::int from reports r where ${FILTER})              as matching,
              (select count(*)::int from reports where resolved_time is null) as open,
              (select count(*)::int from reports)                             as total`,
      params,
    ),
  ])

  return {
    reports: rows.map(toAdminReport),
    matching: counts.matching,
    open: counts.open,
    total: counts.total,
  }
}

function toPerson(json: PersonJson): ReportPerson | null {
  if (!json) return null
  return {
    id: json.id,
    name: json.name ?? json.username,
    username: json.username,
    avatarUrl: json.avatar_url ?? undefined,
  }
}

const millis = (time: Date | string | null) => (time == null ? null : new Date(time).valueOf())

export function toAdminReport(row: ReportRow): AdminReport {
  return {
    id: row.content_id,
    createdTime: millis(row.created_time),
    contentType: row.content_type,
    description: row.description,
    reporter: toPerson(row.reporter),
    reported: toPerson(row.reported),
    conversation: row.has_conversation
      ? {
          messageCount: row.message_count ?? 0,
          anchored: row.anchor_message_id != null,
          purgedTime: millis(row.purged_time),
        }
      : null,
    resolution: row.resolved_time
      ? {
          time: new Date(row.resolved_time).valueOf(),
          by: toPerson(row.resolver),
          note: row.resolution_note,
        }
      : null,
    forumPost: forumPostOfReport(row) ?? null,
    reads: (row.reads ?? []).map((read) => ({
      admin: toPerson(read.admin),
      time: new Date(read.time).valueOf(),
    })),
  }
}
