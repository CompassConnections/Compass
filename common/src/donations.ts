import {stripeDonateLink} from 'common/constants'
import {YEAR_MS} from 'common/util/time'

/**
 * Donations and the supporter badge.
 *
 * Compass runs on donations, and a member who keeps it running may say so on their profile. The badge
 * shows one number: what they gave over the trailing year. A rolling window rather than a lifetime
 * total, so that the badge says "is supporting" and not "once supported", and so that it lapses on its
 * own without anyone having to revoke anything.
 *
 * Rows are entered by hand from /admin/donations — there is no payment webhook — and the member can
 * take the badge off their profile from Settings → Data & Privacy (`profiles.donor_badge_hidden`).
 *
 * Since 2026-11-29 the same table is also the record of every gift for the public accounts
 * (`common/src/financials.ts`, `get-financials`): a row may have no member (a gift made without an
 * account), and carries the payment provider and the fee it kept. `amount_cents` stays what the
 * donor gave, which is what the badge and the supporter list show; what reached Compass is the
 * amount minus the fee.
 *
 * Amounts are integer cents end to end; only the display layer turns them into dollars.
 */

/** How far back the badge looks. */
export const DONOR_BADGE_WINDOW_MS = YEAR_MS

/**
 * The amount the Donate button opens on, in dollars (Martin, 2026-12-08). The donor can change it on
 * the payment page. It is passed in the link, so it changes here and not in Stripe.
 */
export const DEFAULT_DONATION_USD = 50

/**
 * Stripe's payment page opened on a one-time gift of that size, which the donor can still change.
 * `prefilled_amount` is in cents and must be a whole number; an amount outside the link's bounds is
 * ignored by Stripe, which then shows the link's own preset.
 * See https://docs.stripe.com/payment-links/customize (URL parameters).
 */
export const donationUrl = (amountUsd: number) =>
  `${stripeDonateLink}?prefilled_amount=${Math.round(amountUsd * 100)}`

/**
 * Where a gift can come in. Stripe (by card), PayPal and GitHub Sponsors are the ways `/donate`
 * offers since 2026-12-08; Open Collective was one until then. The others are kept so a gift through
 * an old link (the short links in `common/src/external-redirects.ts` still land) can be recorded as
 * what it was.
 */
export const DONATION_PROVIDERS = [
  'stripe',
  'open-collective',
  'paypal',
  'github-sponsors',
  'ko-fi',
  'liberapay',
  'patreon',
  'other',
] as const
export type DonationProvider = (typeof DONATION_PROVIDERS)[number]

/** How each provider is written. Names, so only "Other" is translated where a page shows it. */
export const DONATION_PROVIDER_NAMES: Record<DonationProvider, string> = {
  stripe: 'Stripe',
  'open-collective': 'Open Collective',
  paypal: 'PayPal',
  'github-sponsors': 'GitHub Sponsors',
  'ko-fi': 'Ko-fi',
  liberapay: 'Liberapay',
  patreon: 'Patreon',
  other: 'Other',
}

/** Sanity ceiling on a single hand-entered donation, in dollars. A typo, not a policy. */
export const MAX_DONATION_USD = 1_000_000

export const MAX_DONATION_NOTE_LENGTH = 500

/** How many rows the admin page lists. Newest first; older history stays in the table. */
export const ADMIN_DONATIONS_LIMIT = 500

/** What the profile page gets: nothing more than the number it will draw. */
export type DonorBadge = {
  /** Sum over the window. Zero when there is nothing to show, including when the member opted out. */
  amountCents: number
}

/**
 * One member on the public list of supporters (`get-financials`, shown on `/financials` and
 * `/donate`).
 *
 * Unlike the badge, the amount is the all-time total (decided 2026-11-29): the list sits with the
 * accounts since creation, and a member who gave once, two years ago, still gave. The same switch
 * as the badge takes a member off it (`profiles.donor_badge_hidden`).
 */
export type PublicDonor = {
  name: string
  username: string
  avatarUrl: string | null
  /** Every recorded donation, summed. */
  totalCents: number
  /** The calendar year (UTC) of their first recorded donation. */
  firstYear: number
  /** Whether their profile badge shows right now: a donation inside `DONOR_BADGE_WINDOW_MS`. */
  badgeCurrent: boolean
}

/** One donation as the admin page sees it. */
export type AdminDonation = {
  id: number
  /** Null for a gift made without an account; the three below are null with it. */
  userId: string | null
  name: string | null
  username: string | null
  avatarUrl: string | null
  /** What the donor gave. */
  amountCents: number
  /** What the payment provider kept, never more than the amount. */
  feeCents: number
  provider: DonationProvider | null
  /** ISO timestamp. */
  donatedAt: string
  note: string | null
  adminId: string | null
  createdTime: string
}

export const dollarsToCents = (usd: number) => Math.round(usd * 100)

/**
 * Sum the donations that fall inside the badge window, as of `now`.
 *
 * The same rule the API applies in SQL (`donated_at > now() - interval '365 days'`), kept here so
 * the admin page can show the number the badge is about to show without a second request, and so
 * the rule has a unit test.
 */
export function sumPastYearCents(
  donations: {amountCents: number; donatedAt: string | Date}[],
  now: number = Date.now(),
) {
  const since = now - DONOR_BADGE_WINDOW_MS
  return donations
    .filter((d) => new Date(d.donatedAt).getTime() > since)
    .reduce((sum, d) => sum + d.amountCents, 0)
}

/**
 * "$1,250" or "$12.50": whole dollars when the amount is whole, cents otherwise. Donations are
 * almost always round numbers, and "$50.00" reads as an invoice where "$50" reads as a gift.
 */
export function formatDonationAmount(amountCents: number, locale?: string) {
  const whole = amountCents % 100 === 0
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(amountCents / 100)
}
