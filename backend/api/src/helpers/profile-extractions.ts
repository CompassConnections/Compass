import {HOUR_MS} from 'common/util/time'
import {log} from 'shared/monitoring/log'
import {type SupabaseDirectClient} from 'shared/supabase/init'

// The `profile_extractions` table: an extraction in progress and its result, where every instance
// finds them. Read and written by llm-extract-profile.ts; this file holds what the daily job needs,
// without the page readers that file imports.

/** How long the result of an extraction is kept, and answered again for the same request. */
export const EXTRACTION_RESULT_TTL_MS = 24 * HOUR_MS

/**
 * The daily deletion: extractions older than the day a result is kept. A row holds what was read
 * from the page or the text a member gave. Run by the daily search-alert job.
 */
export async function purgeProfileExtractions(pg: SupabaseDirectClient) {
  const {count} = await pg.one<{count: number}>(
    `with deleted as (
       delete from profile_extractions
       where created_time < now() - make_interval(secs => $(seconds))
       returning 1)
     select count(*)::int as count from deleted`,
    {seconds: EXTRACTION_RESULT_TTL_MS / 1000},
  )
  if (count) log.info('Profile extractions: old rows deleted', {count})
  return count
}
