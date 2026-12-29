// Max number of new conversations a user may start within a rolling 24h window.
// Creating one more than this auto-bans them for suspected spam (see
// `backend/api/src/create-private-user-message-channel.ts`). The same `auto_rate_limit` hold is
// placed on a first message that copies one the sender already sent to someone else (see
// `backend/api/src/helpers/first-message.ts`).
export const MAX_NEW_CHANNELS_PER_DAY = 10

// Same, over a short rolling window of BURST_WINDOW_MINUTES. Catches bursts early: a spammer
// blasting out messages would otherwise get the full daily allowance in the first few minutes
// before the daily limit kicks in.
export const MAX_NEW_CHANNELS_PER_BURST = 3
export const BURST_WINDOW_MINUTES = 20

// Stricter daily limit for an account's first NEW_ACCOUNT_HOURS: almost every scam and bulk account
// is hours old when it writes, and a genuine newcomer rarely opens more than a few conversations on
// the first two days. Going over it is refused and nothing more: unlike the two limits above it
// places no hold, since a keen new member is the likeliest to reach it. The burst limit still holds
// an account that sends them all at once. See docs/automatic-moderation.md.
export const NEW_ACCOUNT_HOURS = 48
export const MAX_NEW_CHANNELS_PER_DAY_NEW_ACCOUNT = 3

/** Whether an account created at `createdTime` (ms) is still under the new-account daily limit. */
export const isNewAccount = (createdTime: number, now = Date.now()) =>
  now - createdTime < NEW_ACCOUNT_HOURS * 60 * 60 * 1000

// Most people one conversation may be started with, the creator included. The two limits above
// count conversations, not recipients, so without this a single "conversation" could reach the
// whole directory at once.
export const MAX_CHANNEL_MEMBERS = 10

// Machine-readable marker on the APIError details, so the frontend can tell an automatic
// "account on hold, pending human review" ban apart from a deliberate admin ban and show the
// reassuring copy instead of a bare "You are banned".
export const AUTO_BAN_UNDER_REVIEW_CODE = 'auto-ban-under-review'

// Rough promise we make to auto-banned users about how long the manual review takes.
export const AUTO_BAN_REVIEW_HOURS = 24

/**
 * Why an account is banned — stored in `users.ban_reason`, null when the account is in good
 * standing. This drives what the banned member is told, which differs sharply by case:
 *
 * - `auto_rate_limit` / `under_review`: provisional. Nobody has judged them yet, so we explain what
 *   happened and promise a human review — most are genuine and get restored.
 * - `confirmed_abuse`: a moderator confirmed a scam, spam or harassment. Permanent, and the copy
 *   says so plainly: no duration, no review promise (there is nothing left to review), and no hint
 *   at what gave them away — scammers just work around whatever signal you name.
 */
export const BAN_REASONS = ['auto_rate_limit', 'under_review', 'confirmed_abuse'] as const

export type BanReason = (typeof BAN_REASONS)[number]

/**
 * What tripped an automatic hold (`ban_reason = 'auto_rate_limit'`), so the member is told what
 * actually happened instead of a list of everything that might have:
 *
 * - `conversation_limit`: too many new conversations (burst or daily).
 * - `duplicate_opener`: a first message copied from one sent to someone else.
 * - `opener_looks`: the model review read the recipient's looks as the main subject of the first
 *   message (a passing compliment is not this, in a message about the profile or in a generic one).
 *   Named to the member because the rule is public (the house rules state it), so
 *   naming it teaches nobody anything, and a genuine member can only do better next time if they
 *   know. Not placed since 2026-12-29: the review in force looks for obvious abuse alone.
 * - `opener_review`: the model review saw a scam pattern. Deliberately not named any further.
 * - `reports`: enough members reported the account (`reportersToHold`). The one cause stored with
 *   `ban_reason = 'under_review'` and not `auto_rate_limit` (`holdReasonOfCause`): a store build
 *   from before it existed then shows its general "on hold" paragraph, which is true, where the
 *   `auto_rate_limit` one would name conversations and first messages. Who reported is never told.
 * - `signup_review`: the signup came from a listed VPN network (`vpn-check.ts`). A quiet hold
 *   (`isQuietHold`): the same limits, and no notice until the member tries to write. Stored as
 *   `under_review`, for the same reason as `reports`. The name says nothing of the network on
 *   purpose: the member's own client reads this value.
 * - `photo_verification`: a moderator asked the member to verify their main photo with a live selfie
 *   (docs/photo-verification.md). The only cause a moderator places by hand, and the only hold the
 *   member lifts on their own, by passing the check. Stored as `under_review`.
 *
 * Kept beside `ban_reason` and not as new values of it: installed store apps treat a reason they do
 * not know as a full lockout (`canBrowseWhileBanned`). It lives in `private_users.data.holdCause`,
 * which only the member reads, set by `placeAutomaticHold` (`backend/shared/src/moderation/hold.ts`)
 * and cleared by `ban-user`. It also rides on the refusal that placed the hold, as `holdCause` in the
 * error details next to `AUTO_BAN_UNDER_REVIEW_CODE`.
 */
export const HOLD_CAUSES = [
  'conversation_limit',
  'duplicate_opener',
  'opener_looks',
  'opener_review',
  'reports',
  'signup_review',
  'photo_verification',
] as const

export type HoldCause = (typeof HOLD_CAUSES)[number]

/**
 * The `ban_reason` a hold with a cause is stored with: `auto_rate_limit`, except for reports, the
 * review of a signup and a required photo verification, which have nothing to do with
 * conversations or first messages.
 */
export const holdReasonOfCause = (cause: HoldCause): BanReason =>
  cause === 'reports' || cause === 'signup_review' || cause === 'photo_verification'
    ? 'under_review'
    : 'auto_rate_limit'

/**
 * A hold the member is not told about until they try to do something it stops (write, post,
 * comment). It takes away exactly what every hold does; only the notice shown beforehand, above the
 * profile grid, is left out. For a signup from a listed VPN: most are genuine and need not be met
 * with "Your account is on hold" on their first screen, and an account made to scam learns nothing
 * from it before a moderator has looked. When they do try, they are told the truth
 * (`AccountOnHoldNotice`): the action is refused, never pretended.
 *
 * A store build from before this does not know the cause and still shows its notice.
 */
export const isQuietHold = (cause: HoldCause | string | null | undefined) =>
  cause === 'signup_review'

/**
 * Reports that put an account on hold without a moderator (docs/automatic-moderation.md). Only
 * reports from members who can know count (`countingReporters` in
 * `backend/api/src/helpers/report-holds.ts`): an account at least `REPORTER_MIN_ACCOUNT_AGE_DAYS`
 * old, not banned itself, who received a message from the reported account. Each member counts
 * once, over the last `REPORT_HOLD_WINDOW_DAYS`.
 *
 * An account in its first `REPORT_HOLD_NEW_ACCOUNT_DAYS` is held on the first such report: scam
 * accounts are almost always new, and a wrong hold costs a newcomer a few hours. For such an
 * account a report of one of its forum posts counts too, which is how an account made to flood the
 * forum is stopped. Any other account takes two members, so one cannot take another offline alone,
 * and its forum posts do not count: what a post can do is answered by hiding the post
 * (`FORUM_REPORTERS_TO_HIDE`), and two members who dislike one post should not close its author's
 * inbox.
 */
export const REPORT_HOLD_WINDOW_DAYS = 7
export const REPORTER_MIN_ACCOUNT_AGE_DAYS = 14
export const REPORT_HOLD_NEW_ACCOUNT_DAYS = 7
export const REPORTERS_TO_HOLD = 2
export const REPORTERS_TO_HOLD_NEW_ACCOUNT = 1

/** Whether an account created at `createdTime` (ms) is still under the stricter report rule. */
export const isNewForReports = (createdTime: number, now = Date.now()) =>
  now - createdTime < REPORT_HOLD_NEW_ACCOUNT_DAYS * 24 * 60 * 60 * 1000

/** How many counting reporters put an account created at `createdTime` (ms) on hold. */
export const reportersToHold = (createdTime: number, now = Date.now()) =>
  isNewForReports(createdTime, now) ? REPORTERS_TO_HOLD_NEW_ACCOUNT : REPORTERS_TO_HOLD

export function isHoldCause(value: unknown): value is HoldCause {
  return HOLD_CAUSES.includes(value as HoldCause)
}

/** Bans that are final: the decision is made and we don't invite the user to wait for a review. */
export function isPermanentBan(reason: BanReason | null | undefined) {
  return reason === 'confirmed_abuse'
}

/**
 * Whether a member under this ban may still look around the site.
 *
 * A provisional hold is not a verdict — nobody has looked at the account yet, and most of them turn
 * out to be genuine. Locking such a member out of the profile grid entirely punishes them for
 * something we haven't established, and it's the part they'd notice most. So a hold takes away what
 * can hurt other people (messaging, posting) and leaves browsing alone; a confirmed ban takes
 * everything.
 *
 * A null reason keeps the old full lockout on purpose: those are signups from a device on the
 * `banned_networks` list (see `backend/shared/src/moderation/banned-networks.ts`), not automatic
 * holds.
 */
export function canBrowseWhileBanned(reason: BanReason | null | undefined) {
  return reason === 'auto_rate_limit' || reason === 'under_review'
}

/**
 * Locked out of the site, as opposed to merely unable to act. Use this for anything that decides
 * whether a member sees content at all; use `isBannedFromPosting` directly for whether they may
 * write, which stays blocked under every ban.
 */
export function isFullyBanned(user: {isBannedFromPosting?: boolean; banReason?: BanReason | null}) {
  return !!user.isBannedFromPosting && !canBrowseWhileBanned(user.banReason)
}

/**
 * What to tell a member who tried to write something while banned.
 *
 * This fires on every attempt *after* the ban, which is the moment that actually shapes how someone
 * feels about it — the explanation at the moment of the auto-ban is seen once, this is seen every
 * time they try again. A bare "You are banned" is wrong for most of the people who see it: a
 * provisional hold is not a verdict, nobody has looked at the account yet, and most turn out to be
 * genuine.
 *
 * So the copy splits on whether anyone has actually judged them:
 *
 * - Provisional (`auto_rate_limit`, `under_review`): say it is a hold and not a decision, say a
 *   person will look, give the rough timeframe, and say plainly that nothing they wrote is lost —
 *   that last one is the fear, and it is cheap to answer. Tagged with `AUTO_BAN_UNDER_REVIEW_CODE`
 *   so the client can render it as a hold rather than as a ban.
 * - Confirmed (`confirmed_abuse`) and hand-curated bans (`null`): short and plain. No review
 *   promise, because there is nothing left to review, and no hint at what gave them away — naming
 *   the signal only teaches the next scammer to avoid it.
 *
 * Deliberately not apologetic in either case. The hold exists to protect other members, and copy
 * that sounds sorry about it reads as though the rule were negotiable.
 */
export function bannedFromWritingError(reason: BanReason | null | undefined) {
  if (isPermanentBan(reason) || !canBrowseWhileBanned(reason)) {
    return {
      message: 'Your account has been suspended and cannot send messages or post.',
      details: {
        resolution: 'If you believe this is a mistake, contact us at /contact.',
      },
    }
  }

  return {
    message:
      `Your account is on hold while we check it, so you can't send messages just yet. ` +
      `This is automatic and it isn't a decision about you: a person reviews every case within ` +
      `${AUTO_BAN_REVIEW_HOURS} hours and restores accounts that look genuine. Nothing you've ` +
      `written has been lost, and you can keep browsing in the meantime.`,
    details: {
      context: AUTO_BAN_UNDER_REVIEW_CODE,
      resolution: "Contact us at /contact if there's anything you'd like us to know.",
    },
  }
}
