import {type ReplyCounts} from 'common/profiles/reply-stats'
import {REPLY_RATE_MAX_AGE_DAYS, REPLY_RATE_MIN_AGE_DAYS} from 'common/stats'
import {type SupabaseDirectClient} from 'shared/supabase/init'

/**
 * The one definition of "a first message, and whether it got a reply", shared by the site-wide
 * figure on /stats and the per-member figures on a profile (docs/first-messages.md, "Reply
 * statistics"). Keeping it in one place is the point: the two must not drift apart.
 *
 * A conversation is opened by whoever sent its first message, and counts as answered once anyone else
 * has written in it. Only message metadata is read (sender, channel, time, visibility); nothing is
 * decrypted.
 *   - `system_status` rows are not something a member wrote, so they neither open nor answer.
 *   - Only two-person channels: in a group, "the person written to" has no meaning.
 *   - A channel with a banned member on either side is left out. Spam that nobody answers, and the
 *     conversations of someone removed for how they wrote, say nothing about how members reply.
 *   - Opened between `REPLY_RATE_MIN_AGE_DAYS` and `REPLY_RATE_MAX_AGE_DAYS` ago (`common/stats.ts`).
 *   - `is distinct from` rather than `<>`: a message whose author has since deleted their account has a
 *     null `user_id`, and in a two-person channel it can only be the other person's.
 *
 * Returns the CTEs `firsts`, `eligible` and `answered` (one row per eligible conversation, with
 * `opened_time` and `replied_time`, the latter null when nobody answered), to be followed by a
 * `select ... from answered`. Takes the named parameters `$(minAgeDays)` and `$(maxAgeDays)`, plus
 * whatever the two filters use.
 *
 * `channelsSql` narrows the channels read at all (a `where` condition on `private_user_messages`);
 * `eligibleSql` adds conditions on an eligible conversation, as `f.channel_id` and `f.opener`. Both
 * are SQL written in this codebase, never values from a request: values go in as named parameters.
 */
export const answeredFirstMessagesCte = (opts: {channelsSql?: string; eligibleSql?: string}) => {
  const {channelsSql = 'true', eligibleSql = 'true'} = opts
  return `firsts as (
       select distinct on (channel_id)
              channel_id, user_id as opener, created_time as opened_time
       from private_user_messages
       where visibility != 'system_status'
         and ${channelsSql}
       order by channel_id, created_time, id
     ),
     eligible as (
       select f.channel_id, f.opener, f.opened_time
       from firsts f
       where f.opener is not null
         and f.opened_time < now() - make_interval(days => $(minAgeDays))
         and f.opened_time >= now() - make_interval(days => $(maxAgeDays))
         and (select count(*)
              from private_user_message_channel_members m
              where m.channel_id = f.channel_id) = 2
         and not exists (
           select 1
           from private_user_message_channel_members m
             join users u on u.id = m.user_id
           where m.channel_id = f.channel_id
             and u.is_banned_from_posting
         )
         and ${eligibleSql}
     ),
     -- \`materialized\`: \`replied_time\` is a subquery, and a caller that reads it more than once (the
     -- count, the median and its filter) would otherwise run it once per mention.
     answered as materialized (
       select e.channel_id,
              e.opener,
              e.opened_time,
              (select min(r.created_time)
               from private_user_messages r
               where r.channel_id = e.channel_id
                 and r.visibility != 'system_status'
                 and r.user_id is distinct from e.opener) as replied_time
       from eligible e
     )`
}

export const REPLY_WINDOW_PARAMS = {
  minAgeDays: REPLY_RATE_MIN_AGE_DAYS,
  maxAgeDays: REPLY_RATE_MAX_AGE_DAYS,
}

/**
 * The first messages `memberId` received, by the shared definition above, and how they answered.
 *
 * On top of it, three exclusions that only make sense for one recipient:
 *   - a block in either direction between the member and the sender (`private_users.data
 *     .blockedUserIds`, the authoritative side of a block; see `helpers/blocks.ts`): the member can no
 *     longer answer, whoever blocked whom;
 *   - a sender the member reported (`reports.user_id` is the reporter, `content_owner_id` the person
 *     reported, whatever was reported: their profile or one of their messages);
 *   - a banned sender, already left out by the shared definition (a banned member on either side).
 * Messages moderation stopped need no clause: a refused or held opener is never stored
 * (`create-private-user-message.ts` throws before the insert), so there is nothing to count.
 *
 * Reads only the member's own channels: `private_user_message_channel_members` by `user_id`, then
 * each channel's messages through `private_user_messages_channel_id_idx` (channel, time).
 */
export async function getFirstMessageReplyCounts(
  pg: SupabaseDirectClient,
  memberId: string,
): Promise<ReplyCounts> {
  const row = await pg.one<{received: number; replied: number; median_ms: number | null}>(
    `with ${answeredFirstMessagesCte({
      channelsSql: `channel_id in (
           select channel_id
           from private_user_message_channel_members
           where user_id = $(memberId)
         )`,
      eligibleSql: `f.opener <> $(memberId)
         and not exists (
           select 1
           from private_users pu
           where (pu.id = $(memberId) and coalesce(pu.data -> 'blockedUserIds', '[]'::jsonb) ? f.opener)
              or (pu.id = f.opener and coalesce(pu.data -> 'blockedUserIds', '[]'::jsonb) ? $(memberId))
         )
         and f.opener not in (
           -- \`not in\` over a set, not a correlated \`not exists\`: \`reports\` has no index on the
           -- reporter, and this way it is read once (a hashed subplan) instead of once per conversation.
           select rp.content_owner_id
           from reports rp
           where rp.user_id = $(memberId)
             and rp.content_owner_id is not null
         )`,
    })}
     select count(*)::int as received,
            count(replied_time)::int as replied,
            (percentile_cont(0.5) within group (
               order by extract(epoch from replied_time - opened_time)
             ) filter (where replied_time is not null)) * 1000 as median_ms
     from answered`,
    {...REPLY_WINDOW_PARAMS, memberId},
  )
  return {
    received: row.received,
    replied: row.replied,
    medianReplyMs: row.median_ms == null ? null : Number(row.median_ms),
  }
}
