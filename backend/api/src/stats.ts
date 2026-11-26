import {getMessagesCount} from 'api/get-messages-count'
import {
  CountryCount,
  DEMOGRAPHIC_FIELDS,
  DemographicField,
  Distribution,
  GROUP_SHARES,
  GroupShare,
  GroupShareKey,
  REPLY_RATE_MAX_AGE_DAYS,
  REPLY_RATE_MIN_AGE_DAYS,
  ReplyRate,
} from 'common/stats'
import {HOUR_MS} from 'common/util/time'
import {createSupabaseDirectClient, SupabaseDirectClient} from 'shared/supabase/init'

import {APIHandler} from './helpers/endpoint'

// Server-side cache for stats data
let cachedData: any = null
let cacheTimestamp: number = 0
const CACHE_DURATION_MS = HOUR_MS

// Below this many respondents a field is not published at all. A distribution drawn from a handful of
// people is noise, and naming the one member in a rare category is the kind of soft de-anonymisation a
// public transparency page should not do. Mirrors the spirit of MIN_COUNTRIES on the frontend.
const MIN_RESPONSES = 4
// Below this many conversations in the window the reply rate is not published: one answer more or less
// would move the percentage by several points.
const MIN_REPLY_RATE_CONVERSATIONS = 20
// The long tail past this is dropped — these are small fixed enums, so the head carries the shape.
const TOP_PER_FIELD = 7

// One breakdown for one profile column, labelled and ordered on the frontend. `$1~` is pg-promise name
// escaping, so the column name is injected as a quoted identifier, never string-concatenated; the values
// only ever come from DEMOGRAPHIC_FIELDS, never from the request.
async function fieldDistribution(
  pg: SupabaseDirectClient,
  field: DemographicField,
  multi: boolean,
): Promise<Distribution | null> {
  const rows = multi
    ? await pg.manyOrNone(
        `with answered as (
           select id, unnest($1~) as v
           from profiles
           where $1~ is not null and array_length($1~, 1) > 0
         )
         select v as value,
                count(*)::int as count,
                (select count(distinct id)::int from answered) as base
         from answered
         where v is not null and v <> ''
         group by v
         order by count desc, v asc`,
        [field],
      )
    : await pg.manyOrNone(
        `select $1~ as value,
                count(*)::int as count,
                (sum(count(*)) over ())::int as base
         from profiles
         where $1~ is not null and $1~ <> ''
         group by $1~
         order by count desc, value asc`,
        [field],
      )

  const base = rows[0]?.base ?? 0
  if (base < MIN_RESPONSES) return null

  return {
    base,
    multi,
    items: rows.slice(0, TOP_PER_FIELD).map((r: any) => ({value: r.value, count: r.count})),
  }
}

// One `GROUP_SHARES` entry: profiles whose array column overlaps `values`, out of those that answered the
// field. Counted per profile (`&&`), so a member who ticks two of the values counts once — the thing a
// sum of per-value bars gets wrong. Column and values both come from GROUP_SHARES, never the request.
async function groupShare(
  pg: SupabaseDirectClient,
  field: DemographicField,
  values: readonly string[],
): Promise<GroupShare | null> {
  const row = await pg.one(
    `select count(*) filter (where $1~ && $2::text[])::int as count,
            count(*)::int as base
     from profiles
     where $1~ is not null and array_length($1~, 1) > 0`,
    [field, values],
  )
  if (row.base < MIN_RESPONSES || row.count < MIN_RESPONSES) return null
  return {count: row.count, base: row.base}
}

// "X% of first messages get a reply". A conversation is opened by whoever sent its first message, and
// counts as answered once anyone else has written in it. Only message metadata is read (sender, channel,
// time, visibility); nothing is decrypted.
//   - `system_status` rows are not something a member wrote, so they neither open nor answer.
//   - Only two-person channels: in a group, "the person written to" has no meaning.
//   - A channel with a banned member on either side is left out. Spam that nobody answers, and the
//     conversations of someone removed for how they wrote, say nothing about how members reply.
//   - `is distinct from` rather than `<>`: a message whose author has since deleted their account has a
//     null `user_id`, and in a two-person channel it can only be the other person's.
async function firstMessageReplyRate(pg: SupabaseDirectClient): Promise<ReplyRate | null> {
  const row = await pg.one(
    `with firsts as (
       select distinct on (channel_id)
              channel_id, user_id as opener, created_time as opened_time
       from private_user_messages
       where visibility != 'system_status'
       order by channel_id, created_time, id
     ),
     eligible as (
       select f.channel_id, f.opener
       from firsts f
       where f.opener is not null
         and f.opened_time < now() - make_interval(days => $1)
         and f.opened_time >= now() - make_interval(days => $2)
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
     )
     select count(*)::int as base,
            count(*) filter (
              where exists (
                select 1
                from private_user_messages r
                where r.channel_id = e.channel_id
                  and r.visibility != 'system_status'
                  and r.user_id is distinct from e.opener
              )
            )::int as replied
     from eligible e`,
    [REPLY_RATE_MIN_AGE_DAYS, REPLY_RATE_MAX_AGE_DAYS],
  )
  if (row.base < MIN_REPLY_RATE_CONVERSATIONS) return null
  return {replied: row.replied, base: row.base}
}

// Age is the one numeric field, so it is bucketed into ordinal ranges rather than grouped raw, and kept
// in age order instead of by size — a histogram, not a ranking.
async function ageDistribution(pg: SupabaseDirectClient): Promise<Distribution | null> {
  const rows = await pg.manyOrNone(
    `select bucket as value,
            count(*)::int as count,
            (sum(count(*)) over ())::int as base
     from (
       select case
                when age < 25 then '18–24'
                when age < 35 then '25–34'
                when age < 45 then '35–44'
                else '45+'
              end as bucket,
              case
                when age < 25 then 1
                when age < 35 then 2
                when age < 45 then 3
                else 4
              end as ord
       from profiles
       where age is not null and age >= 18
     ) t
     group by bucket, ord
     order by ord`,
  )

  const base = rows[0]?.base ?? 0
  if (base < MIN_RESPONSES) return null

  return {base, multi: false, items: rows.map((r: any) => ({value: r.value, count: r.count}))}
}

export const stats: APIHandler<'stats'> = async (_, _auth) => {
  const now = Date.now()

  // Return cached data if still valid
  if (cachedData && now - cacheTimestamp < CACHE_DURATION_MS) {
    return cachedData
  }

  const pg = createSupabaseDirectClient()

  // Each profile-field breakdown is its own query; run them alongside the headline counts. All of it
  // sits behind the hour-long cache, so this whole block runs at most once an hour regardless of traffic.
  const demographicFields = Object.entries(DEMOGRAPHIC_FIELDS) as [
    DemographicField,
    {multi: boolean},
  ][]

  const [
    userCount,
    profileCount,
    eventsCount,
    messagesCount,
    conversationCount,
    genderStats,
    countryStats,
    memberGrowthRows,
    activeMembersCount,
    voteCounts,
    compatibilityCounts,
    demographicResults,
    groupShareResults,
    replyRate,
  ] = await Promise.all([
    pg.one(`SELECT COUNT(*)::int as count FROM users`),
    pg.one(`SELECT COUNT(*)::int as count FROM profiles`),
    pg.one(
      `SELECT COUNT(*)::int as count FROM events WHERE event_start_time > now() and status = 'active'`,
    ),
    getMessagesCount(),
    // Counted off the messages table rather than the channels table: a channel that was created but
    // never written in isn't a conversation anyone had.
    pg.one(`select count(distinct channel_id)::int as count from private_user_messages`),
    pg.manyOrNone(
      `SELECT gender, COUNT(*)::int as count FROM profiles WHERE gender IS NOT NULL GROUP BY gender`,
    ),
    // Grouped in full rather than limited in SQL: the about page shows a top-N bar list but also
    // needs the total number of distinct countries, and both come off the same small result set.
    pg.manyOrNone(
      `select country, count(*)::int as count
         from profiles
         where country is not null and country <> ''
         group by country
         order by count desc, country asc`,
    ),
    // Daily new-profile counts for the growth charts. Bucketed by UTC day to match the frontend's
    // date keying, and aggregated here so the client no longer pulls one row per profile via PostgREST
    // (which both grows unboundedly and is what forced max-rows to sit above the member count).
    // `completed` mirrors the old getCompletedProfilesCreations filter: a real bio or an occupation.
    pg.manyOrNone(
      `select to_char(day, 'YYYY-MM-DD') as day, total, completed
         from (
           select (created_time at time zone 'utc')::date as day,
                  count(*)::int as total,
                  count(*) filter (where bio_length >= 100)::int as completed
             from profiles
             group by 1
         ) t
         order by day`,
    ),
    // Active members = distinct users seen online in the last 30 days. Moved off the client (which used
    // to read the whole user_activity table for this count) into the cached /stats aggregate.
    pg.one(
      `select count(*)::int as count from user_activity where last_online_time > now() - interval '30 days'`,
    ),
    // Proposal and ballot counts for the democracy panel. Counted here because neither table is
    // readable by the client roles any more: individual ballots and anonymous authors are private.
    pg.one(
      `select (select count(*)::int from votes) as proposals,
              (select count(*)::int from vote_results) as ballots`,
    ),
    // Prompt and answer counts for the compatibility panel. The answers table is not readable by the
    // client roles (select is revoked), so the browser's own PostgREST count was refused and the row
    // dropped off /stats. Only the totals leave here, never an answer. Prompts are still client-readable,
    // but are counted alongside so the page makes one request for the panel instead of two.
    pg.one(
      `select (select count(*)::int from compatibility_prompts) as prompts,
              (select count(*)::int from compatibility_answers) as answers`,
    ),
    Promise.all(
      demographicFields.map(([field, {multi}]) =>
        field === 'age' ? ageDistribution(pg) : fieldDistribution(pg, field, multi),
      ),
    ),
    Promise.all(
      (Object.keys(GROUP_SHARES) as GroupShareKey[]).map((key) =>
        groupShare(pg, GROUP_SHARES[key].field, GROUP_SHARES[key].values),
      ),
    ),
    firstMessageReplyRate(pg),
  ])

  const groupShares: Partial<Record<GroupShareKey, GroupShare>> = {}
  ;(Object.keys(GROUP_SHARES) as GroupShareKey[]).forEach((key, i) => {
    const share = groupShareResults[i]
    if (share) groupShares[key] = share
  })

  // Drop the fields that came back null (too few respondents) and key the rest by field name.
  const demographics: Partial<Record<DemographicField, Distribution>> = {}
  demographicFields.forEach(([field], i) => {
    const dist = demographicResults[i]
    if (dist) demographics[field] = dist
  })

  // Calculate gender ratios
  const genderRatio: Record<string, number> = {}
  let totalWithGender = 0

  genderStats?.forEach((stat: any) => {
    if (!['male', 'female'].includes(stat.gender)) return
    genderRatio[stat.gender] = stat.count
    totalWithGender += stat.count
  })

  // Convert to percentages
  const genderPercentage: Record<string, number> = {}
  Object.entries(genderRatio).forEach(([gender, count]) => {
    genderPercentage[gender] = Math.round((count / totalWithGender) * 100)
  })

  const countries: CountryCount[] = (countryStats ?? []).map((row: any) => ({
    country: row.country,
    count: row.count,
  }))

  const result = {
    users: userCount.count,
    profiles: profileCount.count,
    activeMembers: activeMembersCount.count,
    upcomingEvents: eventsCount.count,
    messages: messagesCount.count,
    conversations: conversationCount.count,
    // Left off the payload, not sent as null, when the window holds too few conversations.
    ...(replyRate ? {firstMessageReplies: replyRate} : {}),
    proposals: voteCounts.proposals,
    ballots: voteCounts.ballots,
    compatibilityPrompts: compatibilityCounts.prompts,
    compatibilityAnswers: compatibilityCounts.answers,
    genderRatio: genderPercentage,
    genderCounts: genderRatio,
    // The full ranked list, not a top-N: the /stats world map colours every country with members, and
    // the ranked list under it slices its own head. Still a small payload (one row per country present).
    countries,
    countryCount: countries.length,
    demographics,
    groupShares,
    memberGrowth: (memberGrowthRows ?? []).map((r: any) => ({
      day: r.day,
      total: r.total,
      completed: r.completed,
    })),
  }

  // Update cache
  cachedData = result
  cacheTimestamp = now

  return result
}
