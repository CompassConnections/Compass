import {APIError} from 'common/api/utils'
import {sendDiscordMessage} from 'common/discord/core'
import {QUOTA_CEILING_CODE, QUOTA_OWN_CODE, QUOTA_UNAVAILABLE_CODE} from 'common/rate-limit'
import {log} from 'shared/monitoring/log'
import {metrics} from 'shared/monitoring/metrics'
import {createSupabaseDirectClient} from 'shared/supabase/init'

import {
  type Bucket,
  onceBucket,
  PAID_QUOTAS,
  type PaidQuota,
  type PaidQuotaName,
  quotaBuckets,
} from './limits'
import {giveBackTokens, PAID_STORE_TIMEOUT_MS, paidQuotaMode, takeTokens} from './store'

// The quotas on the calls that cost money (docs/rate-limiting.md): how many a caller may make in a
// day, and how many the whole site may. The numbers are PAID_QUOTAS in ./limits.

/** Who is asking: the Firebase account when signed in, and `countedAddress(clientAddress)`. */
export type QuotaCaller = {uid: string | undefined; address: string}

const DAY_SECONDS = 24 * 60 * 60
const HOUR_SECONDS = 60 * 60

/** Members seen by this process. A `users` row goes away only when the account is deleted. */
const knownMembers = new Set<string>()
const KNOWN_MEMBERS_MAX = 5000

/**
 * Whether the account has a `users` row. A Firebase account without one costs an email address and
 * nothing else, so it is counted by IP address like a visitor. When the database cannot say, the
 * answer is no: the stricter of the two counts.
 */
export const isMember = async (uid: string | undefined) => {
  if (!uid) return false
  if (knownMembers.has(uid)) return true
  try {
    const row = await createSupabaseDirectClient().oneOrNone<{id: string}>(
      'select id from users where id = $(uid)',
      {uid},
    )
    if (!row) return false
    if (knownMembers.size >= KNOWN_MEMBERS_MAX) knownMembers.clear()
    knownMembers.add(uid)
    return true
  } catch (error) {
    log.warn('Paid quota: could not read whether the caller is a member', {error: String(error)})
    return false
  }
}

export type QuotaResult =
  /**
   * `taken`: the buckets the call was taken from, to hand to `giveBackQuota` if the paid call is
   * then never made. Empty when nothing was counted (mode `off`, or a refusal let through).
   */
  | {ok: true; taken: Bucket[]}
  /** `own`: the caller's quota. `ceiling`: the site's. `unavailable`: the count could not be read. */
  | {ok: false; reason: 'own' | 'ceiling' | 'unavailable'; retryAfterSeconds: number}

const WHAT: Record<PaidQuotaName, string> = {
  transcribe: 'Voice auto-fill (OpenAI transcription)',
  extract: 'Profile auto-fill (Gemini extraction)',
  'option-check': 'The duplicate check of new options (Gemini)',
  geodb: 'The city search (GeoDB)',
  assistant: 'The help assistant (Gemini)',
}

/**
 * Posts `content` to the Discord `health` channel if nobody has in the last `everySeconds`, on any
 * instance: the "once" is a bucket of one token. Awaited by its callers, before the response: the
 * prod API has no CPU once a response is sent. Never throws.
 */
export const announceOnce = async (what: string, everySeconds: number, content: string) => {
  const taken = await takeTokens([onceBucket(what, everySeconds)], {remember: false})
  // With no store to say whether it was said already, say nothing: this runs on a failing path.
  if (taken.status !== 'allowed') return
  await sendDiscordMessage(content, 'health')
}

/**
 * Takes one call of `name` from the caller's quota and from the site's ceiling, or from neither.
 *
 * In `log` mode (`PAID_QUOTA_MODE`) a refusal is logged and the call goes through; in `off` mode
 * nothing is counted. The first refusal by a ceiling each day is posted to Discord.
 */
export const takeQuota = async (name: PaidQuotaName, caller: QuotaCaller): Promise<QuotaResult> => {
  const mode = paidQuotaMode()
  if (mode === 'off') return {ok: true, taken: []}

  const quota: PaidQuota = PAID_QUOTAS[name]
  const memberId = (await isMember(caller.uid)) ? caller.uid : undefined
  const {own, ceiling, kind} = quotaBuckets(name, {memberId, address: caller.address})
  const buckets = own ? [own, ceiling] : [ceiling]
  const taken = await takeTokens(buckets, {timeoutMs: PAID_STORE_TIMEOUT_MS})
  if (taken.status === 'allowed') return {ok: true, taken: buckets}

  let result: QuotaResult
  if (taken.status === 'unavailable') {
    metrics.inc('api/rate_limit_fallback', {class: `quota:${name}`})
    if (quota.failOpen) return {ok: true, taken: []}
    result = {ok: false, reason: 'unavailable', retryAfterSeconds: 60}
  } else {
    const reason = taken.bucket.key === ceiling.key ? 'ceiling' : 'own'
    result = {ok: false, reason, retryAfterSeconds: Math.ceil(taken.retryAfterSeconds)}
    if (reason === 'ceiling' && !taken.remembered) {
      await announceOnce(
        `ceiling:${name}:${kind}`,
        DAY_SECONDS,
        `${WHAT[name]} reached its ceiling of ${ceiling.capacity} a day for ` +
          `${quota.sharedCeiling ? 'everyone' : kind === 'new' ? 'new accounts' : 'members'}. ` +
          `It is ${mode === 'enforce' ? 'refused' : 'still let through (log mode)'} until the ` +
          `bucket refills. See docs/rate-limiting.md.`,
      )
    }
  }

  metrics.inc('api/rate_limited', {class: `quota:${name}`})
  log.info('Paid quota: refused', {quota: name, reason: result.reason, caller: kind, mode})
  return mode === 'log' ? {ok: true, taken: []} : result
}

/**
 * Gives a call back to the quota it was taken from (`taken` of `takeQuota`), when it failed before
 * it reached the provider: a recording the provider refused or never got, a link that could not be
 * read. Without it a member who tries five times while the provider is down has used the day's
 * five, with nothing to show for it.
 *
 * Only for a failure that cost nothing. A call the provider answered keeps its place in the quota
 * whatever happens next: a caller who could make an answered call fail afterwards would otherwise
 * spend without limit. Never throws.
 */
export const giveBackQuota = (taken: Bucket[]) => giveBackTokens(taken)

const hours = (seconds: number) => Math.max(1, Math.ceil(seconds / HOUR_SECONDS))

/**
 * "a minute", "about 12 minutes", "about 3 hours": how long until a bucket of a day gives a call
 * again. A quota of 30 a day refills one every 48 minutes, so "a minute" would be a promise that the
 * next try breaks.
 */
export const waitInWords = (seconds: number) => {
  const minutes = Math.max(1, Math.ceil(seconds / 60))
  if (minutes <= 1) return 'a minute'
  if (minutes < 60) return `about ${minutes} minutes`
  const h = hours(seconds)
  return `about ${h} ${h === 1 ? 'hour' : 'hours'}`
}

/**
 * What the caller is told, given the hours (`own`) or the seconds (`ceiling`) until the next call.
 * English: the client translates from `details.context`.
 */
const MESSAGES: Record<
  PaidQuotaName,
  {own: (h: number, seconds: number) => string; ceiling: (seconds: number) => string}
> = {
  transcribe: {
    own: (h) =>
      `You have used today's voice recordings. Type or paste your text instead, or try again in about ${h} ${h === 1 ? 'hour' : 'hours'}.`,
    ceiling: () => 'Auto-fill is paused for today. You can fill in the form by hand.',
  },
  extract: {
    own: (h) =>
      `You have used today's imports. Fill in the form by hand, or try again in about ${h} ${h === 1 ? 'hour' : 'hours'}.`,
    ceiling: () => 'Auto-fill is paused for today. You can fill in the form by hand.',
  },
  'option-check': {
    own: () => 'Too many checks, try again later.',
    ceiling: () => 'Too many checks, try again later.',
  },
  geodb: {
    own: (_h, seconds) => `Too many searches, try again in ${waitInWords(seconds)}.`,
    ceiling: (seconds) => `Too many searches, try again in ${waitInWords(seconds)}.`,
  },
  assistant: {
    own: () => 'Too many questions today.',
    ceiling: () => 'The assistant has reached its limit for today.',
  },
}

/**
 * The quotas whose ceiling answers 429 like the caller's own limit. Their clients, installed apps
 * included, already know what to do with a 429 (the assistant's box sends to /contact) and would
 * show a 503 as a failure.
 */
const CEILING_IS_429: PaidQuotaName[] = ['geodb', 'assistant']

/**
 * The error a refused paid call answers with: a 429 when the caller's own quota is used up, a 503
 * when the site's ceiling is reached or the count cannot be read.
 */
export const quotaError = (name: PaidQuotaName, refused: Exclude<QuotaResult, {ok: true}>) => {
  const {reason, retryAfterSeconds} = refused
  if (reason === 'own') {
    return new APIError(429, MESSAGES[name].own(hours(retryAfterSeconds), retryAfterSeconds), {
      context: QUOTA_OWN_CODE,
      quota: name,
      retryAfterSeconds,
    })
  }
  if (reason === 'ceiling') {
    const message = MESSAGES[name].ceiling(retryAfterSeconds)
    return new APIError(CEILING_IS_429.includes(name) ? 429 : 503, message, {
      context: QUOTA_CEILING_CODE,
      quota: name,
      retryAfterSeconds,
    })
  }
  return new APIError(503, 'This is not available just now. Try again in a minute.', {
    context: QUOTA_UNAVAILABLE_CODE,
    quota: name,
    retryAfterSeconds,
  })
}

/**
 * `takeQuota`, throwing `quotaError` when the call is refused. Returns what was taken, for
 * `giveBackQuota`.
 */
export const assertQuota = async (name: PaidQuotaName, caller: QuotaCaller) => {
  const result = await takeQuota(name, caller)
  if (!result.ok) throw quotaError(name, result)
  return result.taken
}

/**
 * Tells Discord, once an hour at most, that a provider refuses calls for billing or quota, and what
 * that switches off. `status` is the HTTP status the provider answered with.
 */
export const announceProviderRefusal = async (
  provider: 'gemini' | 'openai',
  status: number,
  detail: string,
) => {
  const consequence =
    provider === 'gemini'
      ? 'Until it answers again: profile auto-fill fails, the help assistant sends to /contact, ' +
        'new options are not checked for duplicates, and first messages from accounts older than ' +
        'the review period go through unreviewed (younger accounts are asked to try again).'
      : 'Until it answers again: voice auto-fill fails, and the form says to type or paste.'
  await announceOnce(
    `provider:${provider}`,
    HOUR_SECONDS,
    `${provider === 'gemini' ? 'Gemini' : 'OpenAI'} refuses calls (HTTP ${status}): credit, quota ` +
      `or cap reached? ${consequence}\n${detail.slice(0, 300)}`,
  )
}

/** For tests. */
export const resetKnownMembers = () => knownMembers.clear()
