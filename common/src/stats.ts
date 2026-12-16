/** One row of the country breakdown. `country` is the display name stored on `profiles.country`. */
import {type ImpactPath, isNewSpace, MIN_SPACE_COUNT_SHOWN, type SpaceSlug} from 'common/spaces'
import {type Row} from 'common/supabase/utils'
import {DAY_MS} from 'common/util/time'
import {floor, sumBy} from 'lodash'

export type CountryCount = {
  country: string
  count: number
}

// ─── Demographic distributions ──────────────────────────────────────────────
//
// The profile fields the /stats page breaks down ("who's on Compass"). Listed once here so the backend
// (which aggregates them) and the frontend (which labels and orders them) agree on the set and can't
// drift apart. `multi` marks the array-valued columns: their percentages are of *respondents*, not of
// the whole population, and don't sum to 100 because one profile can select several.
export const DEMOGRAPHIC_FIELDS = {
  age: {multi: false},
  gender: {multi: false},
  education_level: {multi: false},
  political_beliefs: {multi: true},
  religion: {multi: true},
  mbti: {multi: false},
  diet: {multi: true},
  ethnicity: {multi: true},
  orientation: {multi: true},
  pref_relation_styles: {multi: true},
  relationship_status: {multi: true},
  languages: {multi: true},
} as const

export type DemographicField = keyof typeof DEMOGRAPHIC_FIELDS

/**
 * "Share of members who picked *any* of these values" for multi-select fields.
 *
 * A per-value distribution can't answer this: one member who ticks both "vegan" and "vegetarian" counts
 * once in the base and twice in the bars, so adding the bars overstates. These groups are counted per
 * profile on the server instead (`profiles.field && values`), so each member counts once. They back the
 * claims the home page makes in prose ("secular", "more plant-based", "looking for a partner"), which is
 * why the set is small and named rather than open-ended.
 */
export const GROUP_SHARES = {
  secular: {field: 'religion', values: ['atheist', 'agnostic']},
  plantBased: {field: 'diet', values: ['vegan', 'veg']},
  seekingRelationship: {field: 'pref_relation_styles', values: ['relationship']},
} as const satisfies Record<string, {field: DemographicField; values: readonly string[]}>

export type GroupShareKey = keyof typeof GROUP_SHARES

/** Profiles matching a `GROUP_SHARES` entry, against the profiles that answered that field at all. */
export type GroupShare = {count: number; base: number}

/**
 * The window "X% of first messages get a reply" is measured over, in days since the conversation was
 * opened. Younger conversations are left out because the person written to may simply not have answered
 * yet, which would pull the figure down for no reason; older ones because the figure should describe
 * Compass as it is now. Shared so the query and any copy that names the window cannot drift apart.
 */
export const REPLY_RATE_MIN_AGE_DAYS = 7
export const REPLY_RATE_MAX_AGE_DAYS = 90

/** Conversations in the reply-rate window (`base`), and those in which the person written to answered. */
export type ReplyRate = {replied: number; base: number}

/**
 * The share of first messages answered is published only from this ratio up. Under it the figure is
 * left off the `stats` payload, so every page that prints it (home, the space pages, about, /stats)
 * drops it at once, an installed app included; the home page shows the share of members looking for
 * a relationship in its place (`home-content.ts`). The per-member line on a profile is not concerned.
 * The rate measured stays on the payload as `firstMessageRepliesMeasured`, which no page prints.
 * See docs/reply-rates.md for the figure itself and the plan to raise it.
 */
export const MIN_REPLY_RATE_PUBLISHED = 0.7

/**
 * Whether a site-wide reply rate may be published. On the exact ratio, not the rounded percentage:
 * 69.6% is under the floor although it would print as "70%".
 */
export const isReplyRatePublished = (rate: ReplyRate) =>
  rate.base > 0 && rate.replied / rate.base >= MIN_REPLY_RATE_PUBLISHED

/** One bar of a distribution: a raw stored value (e.g. `'bachelors'`) and how many profiles have it. */
export type DistributionItem = {value: string; count: number}

export type Distribution = {
  /**
   * Profiles that answered this field — the denominator for every bar's percentage. For a multi-select
   * field it is the number of *distinct* profiles with at least one selection, so the percentages read
   * as "share of members who told us" rather than a fraction of a fraction.
   */
  base: number
  /** True for array-valued fields; percentages are of respondents and don't sum to 100. */
  multi: boolean
  /** Top values, most common first (age buckets are ordered by age instead). Long tail is dropped. */
  items: DistributionItem[]
}

/**
 * The profile columns a member fills in their own words, besides the bio: the headline and the free
 * line that goes with a choice ("in your own words" under religion, politics, gender, orientation,
 * neurotype, diet, the reason for living for impact), plus the two notes that are text only
 * (accessibility, online communities). Together with the bio, and with what a member writes under
 * their answers to compatibility prompts (`compatibility_answers.explanation`, a table of its own,
 * added in the query: `freeTextCharsSql` in `backend/api/src/stats.ts`), they are what "words per
 * profile" counts on the home page.
 *
 * Not here, on purpose: what a member picks from a list, and the short labels they type that are
 * names more than words of their own (job title, company, university, city). A free-text column
 * added to `profiles` goes in this list too, or it is written and not counted.
 */
export const FREE_TEXT_PROFILE_FIELDS = [
  'headline',
  'religious_beliefs',
  'political_details',
  'gender_details',
  'orientation_details',
  'neurotype_details',
  'diet_details',
  'impact_details',
  'covid_precautions_other',
  'covid_details',
  'covid_partner_needs',
  'accessibility_notes',
  'online_communities',
  // Checked against the table's columns, so a renamed or dropped one fails the build, not the query.
] as const satisfies readonly (keyof Row<'profiles'>)[]

/**
 * Characters per word, for turning a length in characters into a number of words.
 *
 * What a member writes is measured in characters (`profiles.bio_length`, the length of each of
 * `FREE_TEXT_PROFILE_FIELDS`, and the length of what they wrote under their prompt answers), and
 * "words" is what a visitor can picture. English prose runs at five to six characters a word
 * with its space (the home page's own example profile is at 5.0), German nearer seven. Six is on
 * the high side for English, so the figure errs towards fewer words than were written, never more.
 */
export const FREE_TEXT_CHARS_PER_WORD = 6

/**
 * The average number of words a member wrote, from the average number of characters. To the
 * nearest ten: it is an estimate, and "187 words" would claim a precision it does not have.
 */
export const averageFreeTextWords = (averageChars: number) =>
  Math.round(averageChars / FREE_TEXT_CHARS_PER_WORD / 10) * 10

/**
 * The numbers of /stats, for all of Compass or for one space. Every figure that counts people counts
 * the same people, the members of the scope: profiles that are neither paused (`profiles.disabled`)
 * nor banned (`users.is_banned_from_posting`), and for a space only active memberships that pass its
 * rule. A profile not filled in yet is a member; an account with no profile row is not. Activity
 * totals are what those members did. The definition lives in `backend/api/src/stats.ts`
 * (`MEMBER_SQL`, `membersOf`).
 */
export type Stats = {
  /** The same number as `profiles`: everyone counted has a profile. Kept for older callers. */
  users: number
  /** The member count: the people a member could come across, as defined above. */
  profiles: number
  /**
   * The mean number of characters a member wrote in their own words, per profile: the bio
   * (`bio_length`) plus every one of `FREE_TEXT_PROFILE_FIELDS`, plus what they wrote under their
   * answers to compatibility prompts (`compatibility_answers.explanation`). Over the profiles a search lists
   * (a bio of `MIN_BIO_LENGTH` characters or a headline, shown to members), so an account that
   * signed up and wrote nothing does not pull it down: it is the average of the profiles a member
   * would read, not of everyone the count above counts. Shown in words (`averageFreeTextWords`).
   * Absent from a response built before the field existed.
   */
  averageFreeTextChars?: number
  /** Members (as defined above, so not a banned or paused account that still signs in) with a
   *  `user_activity.last_online_time` within the last 30 days. Aggregated server-side and
   *  cached here so the client no longer reads the whole `user_activity` table for a count. */
  activeMembers: number
  upcomingEvents: number
  /** Messages sent in the conversations counted in `conversations`. */
  messages: number
  /** Message channels that carry at least one message — empty channels aren't conversations — and
   *  whose every member is a member of the scope (no banned or paused account in them). */
  conversations: number
  /**
   * How many first messages got an answer: of the one-to-one conversations opened between
   * `REPLY_RATE_MIN_AGE_DAYS` and `REPLY_RATE_MAX_AGE_DAYS` ago, those in which the person written to
   * has sent at least one message. Conversations with a banned member on either side are left out.
   * Omitted when too few conversations fall in the window to publish a percentage, and when under
   * 70% of them were answered (`MIN_REPLY_RATE_PUBLISHED`).
   */
  firstMessageReplies?: ReplyRate
  /**
   * The same counts with no floor on the ratio: present whenever enough conversations fall in the
   * window, under 70% answered included. It is there to follow the rate while it is not published
   * (docs/reply-rates.md §5) and must not be printed on a page: print `firstMessageReplies`. It has
   * a name of its own because app builds from before the floor print whatever that field holds.
   */
  firstMessageRepliesMeasured?: ReplyRate
  /** Proposals on /vote made by members. Counted server-side: `votes` is not readable by the client
   *  roles. */
  proposals: number
  /** Ballots cast by members across all proposals. Counted server-side: `vote_results` is not
   *  readable by the client roles. */
  ballots: number
  /** Compatibility prompts in the pool written by members (the core ones are an admin's). A prompt
   *  whose author deleted their account has no author any more, and is not counted. */
  compatibilityPrompts: number
  /** Answers given to compatibility prompts by members. Counted server-side: SELECT on
   *  `compatibility_answers` is revoked from the client roles (answers are private to their author and
   *  whoever they are shown to), so a PostgREST count from the browser is refused. */
  compatibilityAnswers: number
  genderRatio: Record<string, number>
  genderCounts: Record<string, number>
  /** Every country with at least one member, by profile count descending. Profiles with no country set
   *  are excluded. The full list (not a top-N) so the map can shade every one; consumers slice their own. */
  countries: CountryCount[]
  /** Distinct countries represented — same as `countries.length`, kept for callers that only need the number. */
  countryCount: number
  /**
   * Per-field breakdowns of the member base. A field is omitted entirely when too few members answered
   * it to publish (see the floor in the handler) — a distribution built on a handful of people is both
   * noise and a soft privacy leak, so the card simply doesn't render rather than showing a weak bar.
   */
  demographics: Partial<Record<DemographicField, Distribution>>
  /**
   * The `GROUP_SHARES` counts. Omitted per group under the same respondent floor as `demographics`,
   * and also when the matching count itself is under it, so a small group is never pinned down.
   */
  groupShares: Partial<Record<GroupShareKey, GroupShare>>
  /**
   * Daily new members for the member-growth charts — one row per UTC day the scope gained a member
   * (for a space, the day they joined it), oldest first. Over the same members as `profiles`, so the
   * sum of `total` is the member count. `completed` is the subset a search lists by default: a bio of
   * `MIN_BIO_LENGTH` characters or a headline, either one shown to members (`shownInSearchSql` in
   * `backend/api/src/get-profiles.ts`). Aggregated server-side and cached with the rest of /stats so the
   * client never pulls one row per profile (which also keeps it under the PostgREST max-rows cap as the
   * member base grows). `day` is an ISO `YYYY-MM-DD` string.
   */
  memberGrowth: {day: string; total: number; completed: number}[]
  /**
   * The numbers of each space (docs/spaces.md), for its landing page. Counts of active members with
   * a profile that is not paused or banned. Sent whole; the pages apply their own floors and drop a
   * number that would read as empty.
   */
  spaces?: SpaceStats
}

/**
 * The window "joining every month" is counted over, in days: the last 30, whatever the calendar
 * month. The one window for every place that gives the figure (the README's badge, the early-growth
 * banner of the People directory, "+N this month" on /stats), so they cannot disagree.
 *
 * Until 2026-12-05 the badge gave the average of the last three such windows, because one alone
 * swings (in November 2026 the last four held 83, 145, 128 and 102 new members). Martin's decision
 * that day: the last 30 days as they are, not an average, everywhere.
 */
export const MONTHLY_JOINERS_DAYS = 30

/**
 * New members over the `MONTHLY_JOINERS_DAYS` days up to `now`, that day included, from the daily
 * rows of `Stats.memberGrowth`. A count, not an average. It counts the members who are still here
 * (the rows are over today's members), so someone who joined and left, or was banned, is not in it.
 */
export function monthlyJoiners(memberGrowth: Stats['memberGrowth'], now: Date): number {
  // `day` is a UTC date as `YYYY-MM-DD`, which sorts as text.
  const before = new Date(now.getTime() - MONTHLY_JOINERS_DAYS * DAY_MS).toISOString().slice(0, 10)
  return sumBy(
    memberGrowth.filter((row) => row.day > before),
    'total',
  )
}

/** The two badges at the top of the repository's README, one figure each (`stats-badge` endpoint). */
export const MEMBERSHIP_BADGES = ['members', 'joining'] as const
export type MembershipBadge = (typeof MEMBERSHIP_BADGES)[number]

/** A badge's two halves: the words on the left and the figure on the right. */
export type MembershipBadgeText = {label: string; count: string}

/**
 * The membership as the README's two badges, for a place that cannot do the arithmetic itself:
 * "members | 1100+" and "joining every month | 80+" (`stats-badge` endpoint).
 *
 * Both figures are rounded down, the members to the hundred and the arrivals of the last 30 days
 * (`monthlyJoiners`) to the ten, so the "+" is always true. A figure too small to round is not
 * printed as "0+": it is given exact.
 *
 * English only: the README is.
 *
 * The counts carry no words, so the app reuses them where a sentence gives the same two figures: the
 * early-growth banner of the People directory (`useMembershipFigures` in `web/hooks`).
 */
export function membershipBadges(
  stats: Pick<Stats, 'profiles' | 'memberGrowth'>,
  now: Date,
): Record<MembershipBadge, MembershipBadgeText> {
  const members = floor(stats.profiles, -2)
  const perMonth = monthlyJoiners(stats.memberGrowth, now)
  const joining = floor(perMonth, -1)
  return {
    members: {
      label: 'members',
      count: members > 0 ? `${members}+` : `${stats.profiles}`,
    },
    joining: {
      label: 'joining every month',
      count: joining > 0 ? `${joining}+` : `${perMonth}`,
    },
  }
}

/**
 * The two figures of the banner above a space's directory, from the `stats` of that space: how many
 * members it has, and how many join every month.
 *
 * - `members` is the exact count, as on the space's own page and `/stats?space=`: a space is small
 *   enough that "100+" for 154 would undersell it. Left out under `MIN_SPACE_COUNT_SHOWN`, where a
 *   count reads as empty.
 * - `joining` is the arrivals of the last 30 days rounded down to the ten, as in `membershipBadges`.
 *   Left out while the space is very new (`isNewSpace`, its first 60 days): in the first 30 everyone
 *   in it joined inside the window, so the figure would repeat the member count. Also left out when the members are, and when nobody
 *   joined in the window.
 */
export function spaceGrowthFigures(
  stats: Pick<Stats, 'profiles' | 'memberGrowth'>,
  space: SpaceSlug,
  now: Date,
): {members?: string; joining?: string} {
  if (stats.profiles < MIN_SPACE_COUNT_SHOWN) return {}
  const members = `${stats.profiles}`
  if (isNewSpace(space, now) || monthlyJoiners(stats.memberGrowth, now) === 0) return {members}
  return {members, joining: membershipBadges(stats, now).joining.count}
}

/**
 * What shields.io reads to draw a badge from our own data (its "endpoint" badge,
 * https://shields.io/badges/endpoint-badge). The `label` is the left half, drawn in `labelColor` (grey
 * when left out), and the `message` the right half, drawn in `color`. An empty `label` gives a badge
 * with no left half.
 */
export type ShieldsBadge = {
  schemaVersion: 1
  label: string
  message: string
  color?: string
  labelColor?: string
  /** How long shields.io may keep the badge before asking again, in seconds. */
  cacheSeconds?: number
}

export type SpaceStats = {
  vegan: {
    members: number
    countries: number
    /** Of the members who said what they are looking for, those looking for a relationship. */
    seekingRelationship: GroupShare
    /** `Stats.averageFreeTextChars`, over this space's members. Absent before the field existed. */
    averageFreeTextChars?: number
    /**
     * `Stats.firstMessageReplies`, over the conversations between two members of this space: what
     * the space's landing page prints, in place of the rate of all of Compass. Omitted under the
     * same two floors (too few conversations in the window, or under `MIN_REPLY_RATE_PUBLISHED`
     * of them answered), and absent from a response built before the field existed.
     */
    firstMessageReplies?: ReplyRate
  }
  /**
   * The Covid-conscious space, counted as the Vegan space is: its members who still pass its rule.
   * Absent from a response built before the space existed.
   */
  'covid-conscious'?: SpaceStats['vegan']
  impact: {
    members: number
    /**
     * Of the members who said what they are looking for, those looking for a relationship, as for
     * the Vegan space. Absent from a response built before the field existed.
     */
    seekingRelationship?: GroupShare
    /** Members a keyword search of the space for "effective altruism" finds (aliases included). */
    effectiveAltruists: number
    /** `Stats.averageFreeTextChars`, over this space's members. Absent before the field existed. */
    averageFreeTextChars?: number
    /** As for the Vegan space: the rate between two members of this space, omitted under the floors. */
    firstMessageReplies?: ReplyRate
    /** Members per path; one member can be on several. */
    paths: Record<ImpactPath, number>
    verified: number
  }
}

/**
 * Open-source activity for the public repo. Every field is nullable: the about page evidences the
 * "community owned" claim with these, and a number we could not actually fetch is worse than no
 * number, so the UI renders nothing rather than a zero when GitHub is unreachable.
 */
export type RepoStats = {
  stars: number | null
  forks: number | null
  contributors: number | null
  openIssues: number | null
  lastCommitTime: Date | null
}
