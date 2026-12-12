import {isStaff} from 'api/helpers/profile-gate'
import {FORUM_REPORTERS_TO_HIDE, type ForumReportContentType} from 'common/forum'
import {
  isNewForReports,
  REPORT_HOLD_WINDOW_DAYS,
  REPORTER_MIN_ACCOUNT_AGE_DAYS,
  reportersToHold,
} from 'common/moderation/ban'
import {placeAutomaticHold} from 'shared/moderation/hold'
import {log} from 'shared/monitoring/log'
import {SupabaseDirectClient} from 'shared/supabase/init'
import {getUser} from 'shared/utils'
import {broadcastForumChanged} from 'shared/websockets/helpers'

/**
 * What reports do without a moderator (docs/automatic-moderation.md): enough of them put the
 * reported account on the provisional hold, and enough about one forum post hide that post. Both
 * are undone by a moderator in one step, and both run before the report's response is sent, since
 * the production API gets almost no CPU afterwards.
 *
 * Neither ever fails the report: it is stored first, and a moderator reads it whatever happens here.
 */

/**
 * How many different members whose report counts have reported this account: see
 * `REPORT_HOLD_WINDOW_DAYS` in `common/src/moderation/ban.ts` for the rule and its reasons.
 *
 * - Open reports only, and only those made after a moderator last decided on the account
 *   (`holdReviewedTime`, written by `ban-user`): a hold a moderator lifted is not placed again by the
 *   reports they had already read.
 * - A report about the member (`user`) counts when the reported account wrote to the reporter. The
 *   `report` endpoint takes the reported id from the client, and this is what ties the two together.
 *   The other types that endpoint accepts (`comment`, `contract`) never count: nothing checks whose
 *   content they name.
 * - A report about a forum post counts only against an account in its first days (`forumCounts`).
 *   `report-forum-post` reads the author from the post, so the reported id can be trusted there.
 */
export async function countingReporters(
  pg: SupabaseDirectClient,
  reportedId: string,
  forumCounts: boolean,
) {
  const {count} = await pg.one<{count: number}>(
    `select count(distinct r.user_id)::int as count
     from reports r
              join users reporter on reporter.id = r.user_id
     where r.content_owner_id = $(reportedId)
       and r.user_id <> $(reportedId)
       and r.resolved_time is null
       and r.created_time > now() - make_interval(days => $(windowDays))
       and r.created_time > coalesce(
             (select to_timestamp((pu.data ->> 'holdReviewedTime')::double precision / 1000)
              from private_users pu
              where pu.id = $(reportedId)),
             '-infinity'::timestamptz)
       and reporter.created_time < now() - make_interval(days => $(minAgeDays))
       and not coalesce(reporter.is_banned_from_posting, false)
       and (($(forumCounts) and r.content_type in ('forum_thread', 'forum_reply'))
         or (r.content_type = 'user'
           and exists (select 1
                       from private_user_messages m
                                join private_user_message_channel_members mine
                                     on mine.channel_id = m.channel_id and mine.user_id = r.user_id
                       where m.user_id = $(reportedId)
                         and m.visibility <> 'system_status')))`,
    {
      reportedId,
      forumCounts,
      windowDays: REPORT_HOLD_WINDOW_DAYS,
      minAgeDays: REPORTER_MIN_ACCOUNT_AGE_DAYS,
    },
  )
  return count
}

/**
 * Puts the reported account on hold when enough members whose report counts have reported it, and
 * answers how many did; null when no hold was placed. Staff are never held by reports, and an
 * account already banned is left as it is.
 */
export async function holdIfReportedEnough(
  pg: SupabaseDirectClient,
  reportedId: string | null | undefined,
): Promise<{reporters: number} | null> {
  if (!reportedId) return null
  try {
    const reported = await getUser(reportedId, pg)
    if (!reported || reported.isBannedFromPosting || isStaff(reported)) return null
    const reporters = await countingReporters(pg, reportedId, isNewForReports(reported.createdTime))
    if (reporters < reportersToHold(reported.createdTime)) return null
    await placeAutomaticHold(pg, reportedId, 'reports')
    log.info('Automatic hold placed by reports', {userId: reportedId, reporters})
    return {reporters}
  } catch (e) {
    log.error('Could not check the reports against the hold rule', {reportedId, error: String(e)})
    return null
  }
}

/** The line a report's #reports post gets when it placed a hold. */
export const reportHoldDiscordLine = (hold: {reporters: number} | null) =>
  hold
    ? `**🔨 Automatic hold:** placed on the reported account (${hold.reporters} member${
        hold.reporters === 1 ? '' : 's'
      } whose report counts, in ${REPORT_HOLD_WINDOW_DAYS} days). Lift or confirm it on their profile.`
    : ''

/**
 * Hides a forum post once `FORUM_REPORTERS_TO_HIDE` different established members have reported it
 * (docs/forum.md §6), and answers whether it did. `hide_decided_by` is what keeps this to once: a
 * post a moderator has restored, or removed, is never touched again, whatever is reported after.
 * Members read "Hidden after reports" in its place until a moderator has looked.
 */
export async function hideForumPostIfReportedEnough(
  pg: SupabaseDirectClient,
  type: ForumReportContentType,
  postId: number,
): Promise<boolean> {
  try {
    // `content_id` is `<type>_<post id>_<random>` (`forumReportContentId`), and the type holds one
    // underscore, so the post id is its third part. Not a `like`: `_` is a wildcard there.
    const {count} = await pg.one<{count: number}>(
      `select count(distinct r.user_id)::int as count
       from reports r
                join users reporter on reporter.id = r.user_id
       where r.content_type = $(type)
         and split_part(r.content_id, '_', 3) = $(postId)::text
         and r.resolved_time is null
         and reporter.created_time < now() - make_interval(days => $(minAgeDays))
         and not coalesce(reporter.is_banned_from_posting, false)`,
      {type, postId, minAgeDays: REPORTER_MIN_ACCOUNT_AGE_DAYS},
    )
    if (count < FORUM_REPORTERS_TO_HIDE) return false
    const hidden = await pg.oneOrNone<{id: number}>(
      type === 'forum_reply'
        ? `update forum_replies
           set hidden = true, hide_decided_by = 'reports'
           where id = $(postId) and not hidden and hide_decided_by is null
           returning id`
        : `update forum_threads
           set hidden = true, hide_decided_by = 'reports'
           where id = $(postId) and not hidden and hide_decided_by is null
           returning id`,
      {postId},
    )
    if (!hidden) return false
    broadcastForumChanged()
    log.info('Forum post hidden by reports', {type, postId, reporters: count})
    return true
  } catch (e) {
    log.error('Could not check the reports against the forum hide rule', {
      type,
      postId,
      error: String(e),
    })
    return false
  }
}
