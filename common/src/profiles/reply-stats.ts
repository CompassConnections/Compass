/**
 * How a member answers first messages, as shown beside the Message button on their profile and in
 * the composer that opens from it (docs/first-messages.md, "Reply statistics").
 *
 * Measured with the definition `/stats` uses for the site-wide figure: conversations opened between
 * `REPLY_RATE_MIN_AGE_DAYS` and `REPLY_RATE_MAX_AGE_DAYS` ago (`common/stats.ts`), where the first
 * message came from someone else and any reply from the member counts, a polite "no" included. The
 * SQL lives in `backend/api/src/helpers/first-message-replies.ts`, shared with `/stats`.
 */

/**
 * Below this many first messages received in the window neither figure is shown to anyone: two
 * answers out of three is 67% and says almost nothing. The owner sees how many more it takes.
 */
export const MIN_FIRST_MESSAGES_FOR_REPLY_RATE = 5

/**
 * Below this many answered conversations the median reply time is left out and the rate is shown on
 * its own: the median of one or two replies is one or two anecdotes.
 */
export const MIN_REPLIES_FOR_REPLY_TIME = 3

/** What the query counts for one member. Never sent to anyone but that member. */
export type ReplyCounts = {
  /** First messages received in the window, after the exclusions. */
  received: number
  /** Of those, the conversations the member wrote back in. */
  replied: number
  /** Median time from the first message to the member's first reply, over `replied`. */
  medianReplyMs: number | null
}

/**
 * What a profile carries, as `profile.reply_stats`, for a reader who may see it.
 *
 * Another member gets the percentage and the median only, and only above the minimums: `null` when
 * there is not enough to go on. The owner always gets an object, with their own counts in `own`, so
 * their page can say how far they are from the minimum. Absent (`undefined`) means not asked for,
 * which is how the composer knows to fetch it.
 */
export type ReplyStats = {
  /** Whole percent of first messages answered, or null under `MIN_FIRST_MESSAGES_FOR_REPLY_RATE`. */
  replyRate: number | null
  /** Median time to reply in ms, or null under either minimum. */
  medianReplyMs: number | null
  /** The owner's own counts. Only ever set on the owner's own profile. */
  own?: {received: number; replied: number}
}

/** Applies the two minimums, and keeps the counts for the owner alone. */
export function toReplyStats(counts: ReplyCounts, isOwner: boolean): ReplyStats | null {
  const {received, replied, medianReplyMs} = counts
  const enough = received >= MIN_FIRST_MESSAGES_FOR_REPLY_RATE
  const replyRate = enough ? Math.round((100 * replied) / received) : null
  const median =
    enough && replied >= MIN_REPLIES_FOR_REPLY_TIME && medianReplyMs != null
      ? Math.round(medianReplyMs)
      : null
  if (isOwner) return {replyRate, medianReplyMs: median, own: {received, replied}}
  if (replyRate == null) return null
  return {replyRate, medianReplyMs: median}
}

const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS

/**
 * The median as the phrase "usually within …" takes it: an hour, a number of hours, or a number of
 * days, rounded up so "within" stays true of the median itself. Past a week it is still days ("within
 * 12 days"): the window is only 90 days long, and weeks would round a slow replier into a fast one.
 */
export function replyTimeBucket(ms: number): {unit: 'hour' | 'hours' | 'days'; count: number} {
  if (ms <= HOUR_MS) return {unit: 'hour', count: 1}
  if (ms <= DAY_MS) return {unit: 'hours', count: Math.ceil(ms / HOUR_MS)}
  return {unit: 'days', count: Math.ceil(ms / DAY_MS)}
}
