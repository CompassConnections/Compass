import {donationUrl} from 'common/donations'

/**
 * The deletion reason that means Compass worked: the member is leaving because they found someone
 * here. It is the one reason where the leaving screen celebrates rather than apologises, and where it
 * asks for something — a donation, a testimonial, a follow-up — instead of pitching a reason to stay.
 */
export const FOUND_ON_COMPASS_DELETION_REASON = 'found_connection_on_compass'

/** The follow-up email is only offered, and only honoured, for that reason. */
export const FOLLOW_UP_EMAIL_DELETION_REASON = FOUND_ON_COMPASS_DELETION_REASON

/**
 * Preset donation amounts on the leaving screen, in dollars. The first one is preselected.
 * $50 and $100 until 2026-12-08 (Martin): $50 became what the button on `/donate` opens on, for a
 * member who has not found someone yet, and this screen asks more of one who has.
 */
export const PARTING_DONATION_PRESETS_USD = [100, 200] as const

/** Ceiling on the custom amount field — a typo guard, not a policy. */
export const MAX_PARTING_DONATION_USD = 10_000

/**
 * Stripe's payment page with the amount filled in, the same link as the button on `/donate`
 * (`donationUrl`). There is no checkout of our own, so this is as close to one tap as it gets: the
 * page opens on a one-time gift of that size, paid by card.
 *
 * It was Open Collective's contribution flow (`/donate?amount=50`) until 2026-12-08, when `/donate`
 * moved its button away: Open Collective's fiscal host keeps 10% of every gift on top of the payment
 * fee (docs/money-pages.md, decision 2).
 * See https://docs.opencollective.com/help/collectives/contribution-flow for the old parameters.
 */
export const partingDonationUrl = (amountUsd: number) => donationUrl(amountUsd)

/**
 * What the custom amount field resolves to: a whole number of dollars within bounds, or null when the
 * field is empty or holds something that is not an amount.
 */
export const parsePartingDonationAmount = (raw: string): number | null => {
  const trimmed = raw.trim()
  if (!/^\d+$/.test(trimmed)) return null
  const amount = Number(trimmed)
  if (amount < 1 || amount > MAX_PARTING_DONATION_USD) return null
  return amount
}

/**
 * Why an administrator deletes an account at `/admin/delete-account` (docs/account-deletion.md).
 *
 * - `test_account`    one of our own, made to try something, whose login is lost or no longer needed
 * - `member_request`  the owner asked for it, by email or through /contact, because they cannot sign in
 * - `other`           anything else; the note says what
 */
export const ADMIN_DELETION_REASONS = ['test_account', 'member_request', 'other'] as const
export type AdminDeletionReason = (typeof ADMIN_DELETION_REASONS)[number]

/**
 * What `deleted_users.reason_category` holds for a deletion by an administrator. Prefixed, so that
 * the reasons members give for leaving can be read without these among them.
 */
export const adminDeletionReasonCategory = (reason: AdminDeletionReason) => `admin_${reason}`

export const MAX_ADMIN_DELETION_NOTE_LENGTH = 500

/**
 * One account as `/admin/delete-account` shows it before deleting: enough to tell that it is the
 * right one, and what goes with it.
 *
 * Signing up is two steps (common/src/unfinished-signups.ts), so what an address or an id leads to
 * is either an account (`hasAccount`), or a Firebase login whose owner never filled the profile form.
 * A login alone has no name, no username and nothing in the database.
 */
export type AdminAccountSummary = {
  /** The user id, which is also the Firebase uid. */
  id: string
  hasAccount: boolean
  name: string | null
  username: string | null
  avatarUrl: string | null
  /** As the account has it, or as the login has it when the account has none. */
  email: string | null
  /** ISO time the account was created, or the login when there is no account. */
  createdTime: string | null
  /** ISO time the member was last seen, null when never recorded. */
  lastOnlineTime: string | null
  /** False when the Firebase login is already gone: nobody can sign in to this account. */
  hasLogin: boolean
  /** How the login signs in: `password`, `google.com`, `apple.com`. */
  signInProviders: string[]
  hasProfile: boolean
  isBanned: boolean
  banReason: string | null
  /** Messages they sent. These stay in the other person's conversation, without a name. */
  messagesSent: number
  conversations: number
  /** Gifts recorded for them. These stay in the public accounts, without the member. */
  donations: number
  /** Why the API will refuse to delete this account, null when it will not. */
  blocked: string | null
}
