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
 * What `deleted_users.reason_category` holds when an administrator deleted the account, from the
 * admin section of the member's profile menu (docs/account-deletion.md). No member picks it, so the
 * reasons members give for leaving can be read without these among them.
 */
export const ADMIN_DELETION_REASON = 'admin'

/** How many rows `/admin/deleted-accounts` asks for at a time. */
export const DELETED_ACCOUNTS_PAGE_SIZE = 100

/**
 * One row of `deleted_users`, as `/admin/deleted-accounts` shows it: everything the table holds
 * except the address kept for the follow-up email, which is there for that one message and for
 * nothing else (the page only says that it was asked for).
 */
export type DeletedAccount = {
  id: string
  /** Milliseconds since the epoch: a `Date` in a return type would reach the browser as a string. */
  deletedTime: number
  /** What the account was called. Null on a row whose username was not recorded. */
  username: string | null
  /** A key of the leaving survey, `ADMIN_DELETION_REASON`, or null when no reason was picked. */
  reasonCategory: string | null
  /** What the member wrote in the survey's details box. */
  reasonDetails: string | null
  /** They ticked "email me once in a few months" on the way out. */
  followUpRequested: boolean
  /** When that message went out, in milliseconds. Null while it has not. */
  followUpSentTime: number | null
}

/**
 * The reasons of the leaving survey (`delete-account-survey-modal.tsx`, which holds the translated
 * wording members see) and the administrator's, in English for the admin page. A key that is not
 * here, from an older survey or a script, is shown as stored.
 */
export const DELETION_REASON_LABELS: Record<string, string> = {
  [FOUND_ON_COMPASS_DELETION_REASON]: 'Found a meaningful connection on Compass',
  found_connection_elsewhere: 'Found a connection elsewhere',
  not_enough_relevant_people: 'Not enough relevant people nearby',
  conversations_didnt_progress: 'Conversations didn’t turn into real connections',
  taking_a_break: 'Taking a break from meeting apps',
  other: 'Other',
  [ADMIN_DELETION_REASON]: 'Deleted by an administrator',
}
