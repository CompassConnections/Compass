import {loadProfiles, shownInSearchSql} from 'api/get-profiles'
import {type SpaceSlug} from 'common/spaces'
import {
  CountryCount,
  DEMOGRAPHIC_FIELDS,
  DemographicField,
  Distribution,
  FREE_TEXT_PROFILE_FIELDS,
  GROUP_SHARES,
  GroupShare,
  GroupShareKey,
  isReplyRatePublished,
  ReplyRate,
  SpaceStats,
} from 'common/stats'
import {HOUR_MS} from 'common/util/time'
import {spaceRuleSql} from 'shared/spaces'
import {createSupabaseDirectClient, pgp, SupabaseDirectClient} from 'shared/supabase/init'

import {APIHandler} from './helpers/endpoint'
import {answeredFirstMessagesCte, REPLY_WINDOW_PARAMS} from './helpers/first-message-replies'
import {MEMBER_SQL, MEMBERS_FROM} from './helpers/members'

// Server-side cache for stats data, one entry per scope: all of Compass, and each space.
const cache: Partial<Record<SpaceSlug | 'all', {data: any; timestamp: number}>> = {}
const CACHE_DURATION_MS = HOUR_MS

// Who counts as a member of Compass (`MEMBER_SQL`, `MEMBERS_FROM`) is in `helpers/members.ts`, which
// the milestone post of a signup reads too (`create-user-and-profile.ts`).

/**
 * SQL: who counts as a member of a space. A member of Compass (`MEMBER_SQL`) with an active
 * membership, and for the Vegan space one that still passes its rule: the people a member would
 * actually find there. Written over `sm` (space_members), `p` (profiles) and `u` (users).
 */
const SPACE_MEMBER_SQL = `sm.removed_until is null and ${MEMBER_SQL}`
const SPACE_RULE_SQL: Record<SpaceSlug, string> = {
  vegan: spaceRuleSql('vegan', 'p'),
  impact: spaceRuleSql('impact', 'p'),
  'covid-conscious': spaceRuleSql('covid-conscious', 'p'),
}
const SPACE_MEMBERS_FROM = `from space_members sm
     join profiles p on p.user_id = sm.user_id
     join users u on u.id = sm.user_id`

/**
 * SQL: the members of all of Compass (no `space`) or of one space, as a `from` clause and a `where`
 * condition over `p` (profiles) and `u` (users), and for a space `sm` (space_members). Every count of
 * people on /stats starts from this, so the two scopes cannot drift apart. The slug is a bound value,
 * never concatenated.
 */
const membersOf = (space: SpaceSlug | undefined): {from: string; where: string} =>
  space
    ? {
        from: SPACE_MEMBERS_FROM,
        where: pgp.as.format(
          `sm.space = $(space) and ${SPACE_MEMBER_SQL} and ${SPACE_RULE_SQL[space]}`,
          {space},
        ),
      }
    : {from: MEMBERS_FROM, where: MEMBER_SQL}

/** SQL: the user ids of the members of all of Compass, or of `space`. */
const memberIdsSql = (space: SpaceSlug | undefined) => {
  const {from, where} = membersOf(space)
  return `select p.user_id ${from} where ${where}`
}

/**
 * The scope a request counts over. `profiles` stands in for the profiles table in every query: the
 * profiles of the members (of all of Compass, or of one space) under the table's own name, so the
 * queries read the same either way. `userIn(column)` is a test that a user id column is in scope.
 */
type Scope = {
  space: SpaceSlug | undefined
  profiles: string
  userIn: (column: string) => string
}

const scopeOf = (space: SpaceSlug | undefined): Scope => {
  const ids = memberIdsSql(space)
  return {
    space,
    profiles: `(select * from profiles where user_id in (${ids})) profiles`,
    userIn: (column) => `${column} in (${ids})`,
  }
}

/**
 * SQL: the number of characters a member wrote under their answers to compatibility prompts (the
 * free line "in your own words" an answer can carry, `compatibility_answers.explanation`), summed
 * over all their answers. It is shown on their profile with the answer, so it is part of what a
 * reader of the profile reads. `owner` is the profile's `user_id` column, qualified by the name the
 * query gives the profiles table: the answers table has its own columns, and an unqualified name
 * would be looked up there first.
 */
const promptAnswerCharsSql = (owner: string) =>
  `coalesce((select sum(char_length(ca.explanation)) from compatibility_answers ca where ca.creator_id = ${owner}), 0)`

/**
 * SQL: the number of characters one profile holds in its member's own words. The bio by
 * `bio_length`, which the editor keeps (the bio itself is a rich-text document, not a string), or by
 * its flattened text where a profile was written without the editor; then each free-text column;
 * then what they wrote under their prompt answers (`promptAnswerCharsSql`), which live in a table of
 * their own and not on the profile row.
 * The column names come from a constant and are escaped as identifiers, never concatenated raw.
 * `alias` is the name the query gives the profiles table, where it has one. Without one the table
 * goes by its own name, `profiles` (as `Scope.profiles` names it too).
 */
const freeTextCharsSql = (alias?: string) => {
  const on = alias ? `${alias}.` : ''
  return [
    `coalesce(${on}bio_length, char_length(${on}bio_text), 0)`,
    ...FREE_TEXT_PROFILE_FIELDS.map(
      (field) => `coalesce(char_length(${on}${pgp.as.name(field)}), 0)`,
    ),
    promptAnswerCharsSql(`${alias ?? 'profiles'}.user_id`),
  ].join(' + ')
}

/**
 * SQL: the mean of `freeTextCharsSql` over the profiles a member would come across, as an aggregate
 * to select. Only the profiles a search lists are averaged (`shownInSearchSql`: a bio of 500
 * characters or a headline): an account that signed up and wrote nothing is not a profile anyone
 * reads, and counting it as zero would describe sign-ups, not profiles. Zero when there is none.
 */
const averageFreeTextCharsSql = (alias?: string) =>
  `coalesce(round(avg(${freeTextCharsSql(alias)}) filter (where ${shownInSearchSql(alias)})), 0)::int`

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
  scope: Scope,
  field: DemographicField,
  multi: boolean,
): Promise<Distribution | null> {
  const rows = multi
    ? await pg.manyOrNone(
        `with answered as (
           select id, unnest($1~) as v
           from ${scope.profiles}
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
         from ${scope.profiles}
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
  scope: Scope,
  field: DemographicField,
  values: readonly string[],
): Promise<GroupShare | null> {
  const row = await pg.one(
    `select count(*) filter (where $1~ && $2::text[])::int as count,
            count(*)::int as base
     from ${scope.profiles}
     where $1~ is not null and array_length($1~, 1) > 0`,
    [field, values],
  )
  if (row.base < MIN_RESPONSES || row.count < MIN_RESPONSES) return null
  return {count: row.count, base: row.base}
}

// "X% of first messages get a reply". The definition (what opens a conversation, what answers it, the
// window, two-person channels only, no banned member on either side) is `answeredFirstMessagesCte`,
// shared with the per-member figures on a profile so the two cannot drift apart. Only message metadata
// is read; nothing is decrypted.
//   - Left out (null) under `MIN_REPLY_RATE_CONVERSATIONS` conversations. Whether it is published
//     (70% of them answered, `MIN_REPLY_RATE_PUBLISHED` in `common/stats.ts`) is decided where the
//     payload is built: the rate measured goes out either way, under a name no page reads.
//   - Scoped to a space, only conversations whose members are all in it. For all of Compass the
//     member rule (`MEMBER_SQL`) is not applied on top of the ban test: a conversation with a
//     member who has since paused still says how members answer.
async function firstMessageReplyRate(
  pg: SupabaseDirectClient,
  scope: Scope,
): Promise<ReplyRate | null> {
  const row = await pg.one(
    `with ${answeredFirstMessagesCte({
      eligibleSql: scope.space ? inScopeChannel(scope, 'f.channel_id') : 'true',
    })}
     select count(*)::int as base,
            count(replied_time)::int as replied
     from answered`,
    REPLY_WINDOW_PARAMS,
  )
  if (row.base < MIN_REPLY_RATE_CONVERSATIONS) return null
  return {replied: row.replied, base: row.base}
}

/**
 * A space's own reply rate, for its landing page: over the conversations between two of its members,
 * and only when it may be printed (enough conversations in the window, and `MIN_REPLY_RATE_PUBLISHED`
 * of them answered). Null otherwise, and the page prints its stand-in.
 */
const publishedSpaceReplyRate = async (
  pg: SupabaseDirectClient,
  space: SpaceSlug,
): Promise<ReplyRate | null> => {
  const rate = await firstMessageReplyRate(pg, scopeOf(space))
  return rate && isReplyRatePublished(rate) ? rate : null
}

/**
 * SQL: the channel `channelIdSql` is inside the scope, meaning every member of it is. A space's
 * conversations are the ones its members have with each other; those of all of Compass, the ones
 * with no banned or paused member in them.
 */
const inScopeChannel = (scope: Scope, channelIdSql: string) =>
  `not exists (
     select 1 from private_user_message_channel_members scm
     where scm.channel_id = ${channelIdSql} and not (${scope.userIn('scm.user_id')})
   )`

// Age is the one numeric field, so it is bucketed into ordinal ranges rather than grouped raw, and kept
// in age order instead of by size — a histogram, not a ranking.
async function ageDistribution(
  pg: SupabaseDirectClient,
  scope: Scope,
): Promise<Distribution | null> {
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
       from ${scope.profiles}
       where age is not null and age >= 18
     ) t
     group by bucket, ord
     order by ord`,
  )

  const base = rows[0]?.base ?? 0
  if (base < MIN_RESPONSES) return null

  return {base, multi: false, items: rows.map((r: any) => ({value: r.value, count: r.count}))}
}

/**
 * The numbers of the two spaces, for their landing pages (docs/spaces.md §9). Members are active
 * memberships whose profile is neither paused nor banned, and for the Vegan space still passes its
 * rule, so the pages count the people a member would actually find.
 */
const EFFECTIVE_ALTRUISM_KEYWORD = 'effective altruism'

const getSpaceStats = async (pg: SupabaseDirectClient): Promise<SpaceStats> => {
  const member = SPACE_MEMBER_SQL
  const from = SPACE_MEMBERS_FROM
  // The Vegan and Covid-conscious spaces are counted alike: the members who still pass the rule.
  const ruleSpace = (space: 'vegan' | 'covid-conscious') =>
    pg.one(
      `select count(*)::int as members,
              count(distinct nullif(p.country, ''))::int as countries,
              count(*) filter (where p.pref_relation_styles @> array['relationship'])::int as relationship,
              count(*) filter (where cardinality(p.pref_relation_styles) > 0)::int as base,
              ${averageFreeTextCharsSql('p')} as chars
       ${from}
       where sm.space = $(space) and ${member} and ${SPACE_RULE_SQL[space]}`,
      {space},
    )
  const [vegan, covid, impact, effectiveAltruists, veganReplies, covidReplies, impactReplies] =
    await Promise.all([
      ruleSpace('vegan'),
      ruleSpace('covid-conscious'),
      pg.one(
        `select count(*)::int as members,
              count(*) filter (where p.pref_relation_styles @> array['relationship'])::int as relationship,
              count(*) filter (where cardinality(p.pref_relation_styles) > 0)::int as base,
              count(*) filter (where sm.paths || sm.verified_paths @> array['work'])::int as work,
              count(*) filter (where sm.paths || sm.verified_paths @> array['giving'])::int as giving,
              count(*) filter (where sm.paths || sm.verified_paths @> array['time'])::int as time,
              count(*) filter (where sm.paths || sm.verified_paths @> array['preparing'])::int as preparing,
              count(*) filter (where cardinality(sm.verified_paths) > 0)::int as verified,
              ${averageFreeTextCharsSql('p')} as chars
       ${from}
       where sm.space = 'impact' and ${member}`,
      ),
      // The keyword search of the Impact directory, run as a member would type it: the same alias
      // expansion ("EA", "effective altruist", ...) and the same match across the whole profile, not
      // only causes. Counting through `loadProfiles` keeps the figure equal to what the search returns.
      loadProfiles({name: EFFECTIVE_ALTRUISM_KEYWORD, space: 'impact', limit: 1}, pg).then(
        (r) => r.count,
      ),
      // Each space's page prints the reply rate of its own members, not the one of all of Compass.
      publishedSpaceReplyRate(pg, 'vegan'),
      publishedSpaceReplyRate(pg, 'covid-conscious'),
      publishedSpaceReplyRate(pg, 'impact'),
    ])
  return {
    vegan: {
      members: vegan.members,
      countries: vegan.countries,
      seekingRelationship: {count: vegan.relationship, base: vegan.base},
      averageFreeTextChars: vegan.chars,
      // Left off, not sent as null, as on the payload itself.
      ...(veganReplies ? {firstMessageReplies: veganReplies} : {}),
    },
    'covid-conscious': {
      members: covid.members,
      countries: covid.countries,
      seekingRelationship: {count: covid.relationship, base: covid.base},
      averageFreeTextChars: covid.chars,
      ...(covidReplies ? {firstMessageReplies: covidReplies} : {}),
    },
    impact: {
      members: impact.members,
      seekingRelationship: {count: impact.relationship, base: impact.base},
      effectiveAltruists,
      averageFreeTextChars: impact.chars,
      ...(impactReplies ? {firstMessageReplies: impactReplies} : {}),
      paths: {
        work: impact.work,
        giving: impact.giving,
        time: impact.time,
        preparing: impact.preparing,
      },
      verified: impact.verified,
    },
  }
}

/**
 * Daily new members for the growth chart, over the same members as every other count (`membersOf`),
 * so the chart's last cumulative point is the member count. For all of Compass, a member arrives when
 * their profile is created; for a space, when they joined it: a member who signed up before the space
 * existed was not part of its growth until then. `completed` counts the ones with a profile a search
 * lists by default (`shownInSearchSql`), so the chart's second line, the band above it and the search
 * share one definition.
 */
const memberGrowthRows = (pg: SupabaseDirectClient, space: SpaceSlug | undefined) => {
  const {from, where} = membersOf(space)
  const arrived = space ? 'sm.joined_at' : 'p.created_time'
  return pg.manyOrNone(
    `select to_char(day, 'YYYY-MM-DD') as day, total, completed
       from (
         select (${arrived} at time zone 'utc')::date as day,
                count(*)::int as total,
                count(*) filter (where ${shownInSearchSql('p')})::int as completed
           ${from}
           where ${where}
           group by 1
       ) t
       order by day`,
  )
}

/**
 * Messages and the conversations they make up. A conversation is a channel that carries at least one
 * message: one created but never written in isn't a conversation anyone had. Only the conversations
 * in scope (`inScopeChannel`): for a space, the ones its members have with each other; for all of
 * Compass, the ones between members, with no banned or paused account in them.
 */
const messageCounts = async (
  pg: SupabaseDirectClient,
  scope: Scope,
): Promise<{messages: number; conversations: number}> =>
  pg.one(
    `select count(*)::int as messages, count(distinct msg.channel_id)::int as conversations
     from private_user_messages msg
     where ${inScopeChannel(scope, 'msg.channel_id')}`,
  )

/**
 * The /stats numbers, for all of Compass or for one space (`space`). Every count is over the members
 * of the scope (`membersOf`: not banned, not paused, and for a space an active membership): who they
 * are, how many joined when, and what they do (the prompts and answers they wrote, the proposals they
 * made and the ballots they cast, the conversations they have with each other). Upcoming events and
 * the numbers of each space (`spaces`) stay Compass-wide.
 */
export const stats: APIHandler<'stats'> = async (props, _auth) => {
  const now = Date.now()
  const key = props.space ?? 'all'

  // Return cached data if still valid
  const cached = cache[key]
  if (cached && now - cached.timestamp < CACHE_DURATION_MS) {
    return cached.data
  }

  const pg = createSupabaseDirectClient()
  const scope = scopeOf(props.space)
  const {profiles, userIn} = scope

  // Each profile-field breakdown is its own query; run them alongside the headline counts. All of it
  // sits behind the hour-long cache, so this whole block runs at most once an hour regardless of traffic.
  const demographicFields = Object.entries(DEMOGRAPHIC_FIELDS) as [
    DemographicField,
    {multi: boolean},
  ][]

  const [
    profileCount,
    freeText,
    eventsCount,
    messageCountResults,
    genderStats,
    countryStats,
    memberGrowth,
    activeMembersCount,
    voteCounts,
    compatibilityCounts,
    demographicResults,
    groupShareResults,
    replyRate,
    spaceStats,
  ] = await Promise.all([
    // The member count. It is also `users` in the payload: everyone counted has a profile, so its
    // users are its members. An account with no profile row is not one (`MEMBER_SQL`).
    pg.one(`SELECT COUNT(*)::int as count FROM ${profiles}`),
    // How much members write in their own words: the mean length in characters, per profile, of the
    // bio plus every free-text field (`FREE_TEXT_PROFILE_FIELDS`) plus what they wrote under their
    // prompt answers (`promptAnswerCharsSql`), over the profiles a search lists
    // (see `averageFreeTextCharsSql`). Only lengths are read here, never the text, and a field a
    // member keeps to themselves counts too: a length in an average over many shows nothing of it.
    pg.one(`select ${averageFreeTextCharsSql()} as chars from ${profiles}`),
    pg.one(
      `SELECT COUNT(*)::int as count FROM events WHERE event_start_time > now() and status = 'active'`,
    ),
    // Counted off the messages table rather than the channels table: a channel that was created but
    // never written in isn't a conversation anyone had.
    messageCounts(pg, scope),
    pg.manyOrNone(
      `SELECT gender, COUNT(*)::int as count FROM ${profiles} WHERE gender IS NOT NULL GROUP BY gender`,
    ),
    // Grouped in full rather than limited in SQL: the about page shows a top-N bar list but also
    // needs the total number of distinct countries, and both come off the same small result set.
    pg.manyOrNone(
      `select country, count(*)::int as count
         from ${profiles}
         where country is not null and country <> ''
         group by country
         order by count desc, country asc`,
    ),
    // Daily new-profile counts for the growth charts. Bucketed by UTC day to match the frontend's
    // date keying, and aggregated here so the client no longer pulls one row per profile via PostgREST
    // (which both grows unboundedly and is what forced max-rows to sit above the member count).
    // `completed` is the search's own test of a profile with something to show (`shownInSearchSql`).
    memberGrowthRows(pg, props.space),
    // Active members = distinct members of the scope seen online in the last 30 days, so a banned or
    // paused account that still signs in is not one of them. Moved off the client (which used
    // to read the whole user_activity table for this count) into the cached /stats aggregate.
    pg.one(
      `select count(*)::int as count from user_activity
       where last_online_time > now() - interval '30 days' and ${userIn('user_id')}`,
    ),
    // Proposal and ballot counts for the democracy panel. Counted here because neither table is
    // readable by the client roles any more: individual ballots and anonymous authors are private.
    pg.one(
      `select (select count(*)::int from votes where ${userIn('creator_id')}) as proposals,
              (select count(*)::int from vote_results where ${userIn('user_id')}) as ballots`,
    ),
    // Prompt and answer counts for the compatibility panel. The answers table is not readable by the
    // client roles (select is revoked), so the browser's own PostgREST count was refused and the row
    // dropped off /stats. Only the totals leave here, never an answer. Prompts are still client-readable,
    // but are counted alongside so the page makes one request for the panel instead of two.
    pg.one(
      `select (select count(*)::int from compatibility_prompts where ${userIn('creator_id')}) as prompts,
              (select count(*)::int from compatibility_answers where ${userIn('creator_id')}) as answers`,
    ),
    Promise.all(
      demographicFields.map(([field, {multi}]) =>
        field === 'age' ? ageDistribution(pg, scope) : fieldDistribution(pg, scope, field, multi),
      ),
    ),
    Promise.all(
      (Object.keys(GROUP_SHARES) as GroupShareKey[]).map((key) =>
        groupShare(pg, scope, GROUP_SHARES[key].field, GROUP_SHARES[key].values),
      ),
    ),
    firstMessageReplyRate(pg, scope),
    getSpaceStats(pg),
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
    users: profileCount.count,
    profiles: profileCount.count,
    averageFreeTextChars: freeText.chars,
    activeMembers: activeMembersCount.count,
    upcomingEvents: eventsCount.count,
    messages: messageCountResults.messages,
    conversations: messageCountResults.conversations,
    // Left off the payload, not sent as null, when the window holds too few conversations.
    // `firstMessageReplies` is the one the pages print, so it is also left off under
    // `MIN_REPLY_RATE_PUBLISHED`. Decided here, not on each page, so the figure leaves every page
    // together, a build already installed on a phone included: the builds from before the floor
    // print whatever this field holds.
    ...(replyRate && isReplyRatePublished(replyRate) ? {firstMessageReplies: replyRate} : {}),
    // The same rate with no floor on the ratio, for following it while it is not published
    // (docs/reply-rates.md §5). Under a name of its own because of those builds. No page reads it.
    ...(replyRate ? {firstMessageRepliesMeasured: replyRate} : {}),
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
    spaces: spaceStats,
    memberGrowth: (memberGrowth ?? []).map((r: any) => ({
      day: r.day,
      total: r.total,
      completed: r.completed,
    })),
  }

  // Update cache
  cache[key] = {data: result, timestamp: now}

  return result
}
