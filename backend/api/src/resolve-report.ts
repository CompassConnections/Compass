import {APIErrors, APIHandler} from 'api/helpers/endpoint'
import {throwErrorIfNotAdmin} from 'shared/helpers/auth'
import {createSupabaseDirectClient} from 'shared/supabase/init'

/**
 * Resolves a report, or reopens a resolved one (docs/reported-conversations.md).
 *
 * Resolving records who and when, with an optional note, and locks an attached conversation: it can
 * no longer be read, and its copied messages are deleted `REPORTED_CONVERSATION_RETENTION_DAYS` later.
 * Reopening, for a contested decision, clears the resolution so the copy can be read again while it
 * is still kept. Admins only, as the conversation is.
 *
 * Banning is not done here: it stays on the profile, where it was.
 */
export const resolveReport: APIHandler<'resolve-report'> = async (
  {reportId, note, reopen},
  auth,
) => {
  await throwErrorIfNotAdmin(auth.uid)

  const pg = createSupabaseDirectClient()
  const updated = reopen
    ? await pg.oneOrNone<{content_id: string}>(
        `update reports
         set resolved_time   = null,
             resolved_by     = null,
             resolution_note = null
         where content_id = $(reportId)
         returning content_id`,
        {reportId},
      )
    : // Resolving twice keeps the first resolution: its time is what the 30 days run from.
      await pg.oneOrNone<{content_id: string}>(
        `update reports
         set resolved_time   = coalesce(resolved_time, now()),
             resolved_by     = coalesce(resolved_by, $(adminId)),
             resolution_note = coalesce(resolution_note, $(note))
         where content_id = $(reportId)
         returning content_id`,
        {reportId, adminId: auth.uid, note: note || null},
      )

  if (!updated) throw APIErrors.notFound('Report not found')
  return {success: true}
}
