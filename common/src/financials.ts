import {groupBy, mapValues, maxBy, minBy, range, sumBy, uniq} from 'lodash'

import type {PublicDonor} from './donations'

/**
 * The accounts of Compass: every expense and every gift received, since the domain was bought.
 *
 * The rows live in Postgres (decided 2026-11-29, docs/money-pages.md): expenses in `expenses`, gifts
 * in `donations`, both entered by an admin at `/admin/expenses` and `/admin/donations`. No amount is
 * typed in the code, the markdown or the translations. The pages read one public endpoint,
 * `get-financials`, which sends the rows and the totals computed here from them, so the home strip,
 * About, `/donate` and `/financials` cannot disagree, and a total cannot drift from its rows the way
 * the old hand-typed `FINANCIALS` constant did (it had missed two gifts the spreadsheet listed).
 * The Google spreadsheet that used to be the record stays linked from `/financials` only for its
 * cost projections by number of members.
 *
 * Read in the browser, like the live member numbers on About: the pages stay static (the apps are a
 * static export), and every sentence that names a figure has a wording without it, for while the
 * request is in flight or when it fails.
 *
 * Gifts carry no names here. Who gave, for members who chose to be listed, is the supporter list
 * (`PublicDonor`); a gift made without an account is a `donations` row with no member.
 *
 * Amounts are integer cents, as in `common/src/donations.ts`, so sums never drift by a float.
 * Dates are calendar days (`YYYY-MM-DD`), not timestamps: a receipt has a day, not a time zone.
 */

/**
 * What an expense paid for. The order is the order of the table on `/financials`. The same list is
 * the check constraint on `expenses.category` (supabase/migrations/*_expenses_and_guest_gifts.sql).
 */
export const EXPENSE_CATEGORIES = [
  'api-hosting',
  'database',
  'app-stores',
  'location-data',
  'domain',
] as const
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]

/**
 * Sanity ceiling on a single hand-entered expense, in dollars. A typo, not a policy. Also the ceiling
 * on the amount as typed in euros, before it is converted.
 */
export const MAX_EXPENSE_USD = 100_000
export const MAX_EXPENSE_LABEL_LENGTH = 200
export const MAX_EXPENSE_NOTE_LENGTH = 500

/**
 * The currencies a bill can be typed in at `/admin/expenses`. The accounts stay in US dollars: a bill
 * in euros is converted by `create-expense` at the latest European Central Bank reference rate when it
 * is saved, and the original amount and the rate go into its admin note (`eurConversionNote`).
 */
export const EXPENSE_CURRENCIES = ['USD', 'EUR'] as const
export type ExpenseCurrency = (typeof EXPENSE_CURRENCIES)[number]

/**
 * An amount in euros, in US cents at `usdPerEur`. The euros are rounded to the cent first, as on the
 * receipt, then the dollars to the nearest cent. The product of whole cents and a rate with a few
 * decimals is exact in decimal but not in binary (3000 × 1.0835 is 3250.5, computed as
 * 3250.4999999999995, which would round down), so it is fixed to six decimals before rounding, which
 * a rate of up to six decimals leaves exact.
 */
export const eurToUsdCents = (amountEur: number, usdPerEur: number) => {
  const eurCents = Math.round(amountEur * 100)
  return Math.round(Number((eurCents * usdPerEur).toFixed(6)))
}

/**
 * The line added to an expense's admin note when it was typed in euros, so the stored dollar figure
 * can be checked against the receipt: "Entered as 12.00 EUR at 1.0834 USD per EUR (ECB, 2026-11-28)".
 * The rate is written as the bank published it, unrounded; `rateDate` is the day it was published,
 * not the day of the bill.
 */
export const eurConversionNote = (amountEur: number, usdPerEur: number, rateDate: string) =>
  `Entered as ${(Math.round(amountEur * 100) / 100).toFixed(2)} EUR at ${usdPerEur} USD per EUR (ECB, ${rateDate})`

/**
 * The admin's own note followed by the conversion line, or the line alone. Joined with a full stop,
 * as the admin list joins the category and the note, unless the note already ends a sentence.
 */
export const appendNoteLine = (note: string | null | undefined, line: string) => {
  const own = note?.trim()
  if (!own) return line
  return /[.!?]$/.test(own) ? `${own} ${line}` : `${own}. ${line}`
}

/** One expense as the public pages see it. */
export type LedgerExpense = {
  /** The day it was charged, `YYYY-MM-DD`. */
  date: string
  /** What the receipt says, in English. */
  label: string
  category: ExpenseCategory
  amountCents: number
}

/** One gift as the public pages see it: no name, whoever gave it. */
export type LedgerGift = {
  /** The day it arrived, `YYYY-MM-DD` (UTC). */
  date: string
  /** Where it came in (`DONATION_PROVIDERS`), or null when nobody recorded it. */
  provider: string | null
  /** What the giver paid. */
  givenCents: number
  /** What reached Compass, after the provider's fee. */
  receivedCents: number
}

/** One expense as the admin page sees it. */
export type AdminExpense = LedgerExpense & {
  id: number
  note: string | null
  adminId: string | null
  createdTime: string
}

/** `YYYY-MM-DD` to the number of months since year 0, so two dates subtract to a month count. */
const monthIndex = (date: string) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1

export type LedgerSummary = {
  /** Every expense. */
  spentCents: number
  /** What givers paid, before fees. */
  givenCents: number
  /** What the payment providers kept. */
  feesCents: number
  /** What reached Compass: given minus fees. This is "donated" on every page. */
  receivedCents: number
  /** Spent minus received: paid by the founder. */
  shortfallCents: number
  giftCount: number
  /** Spent per category, every category present (zero when it has no row). */
  byCategory: Record<ExpenseCategory, number>
  /** The calendar years the expenses fall in, oldest first. */
  years: number[]
  /** Spent per category and year: `byCategoryAndYear[category][year]`, zero when empty. */
  byCategoryAndYear: Record<ExpenseCategory, Record<number, number>>
  /** Spent per year. */
  byYear: Record<number, number>
  /**
   * Spent divided by the calendar months the expenses span, first and last month included (August
   * 2025 to October 2026 is 15). What makes "less than $100 a month" checkable. Zero with no rows.
   */
  monthlyAverageCents: number
  /**
   * The latest expense and the latest gift, `YYYY-MM-DD`, or null with none. Two dates and not one,
   * so a recent gift cannot make the expenses look up to date (decided 2026-11-29).
   */
  lastExpenseDate: string | null
  lastGiftDate: string | null
}

/** Every total the pages state, from the rows. Pure, so it has a unit test. */
export function summarizeLedger(
  expenses: readonly LedgerExpense[],
  gifts: readonly LedgerGift[],
): LedgerSummary {
  const spentCents = sumBy(expenses, 'amountCents')
  const givenCents = sumBy(gifts, 'givenCents')
  const receivedCents = sumBy(gifts, 'receivedCents')

  const yearOf = (e: LedgerExpense) => Number(e.date.slice(0, 4))
  const years = uniq(expenses.map(yearOf)).sort((a, b) => a - b)
  const byCat = groupBy(expenses, 'category')
  const byCategory = Object.fromEntries(
    EXPENSE_CATEGORIES.map((c) => [c, sumBy(byCat[c] ?? [], 'amountCents')]),
  ) as Record<ExpenseCategory, number>
  const byCategoryAndYear = Object.fromEntries(
    EXPENSE_CATEGORIES.map((c) => {
      const perYear = groupBy(byCat[c] ?? [], yearOf)
      return [c, Object.fromEntries(years.map((y) => [y, sumBy(perYear[y] ?? [], 'amountCents')]))]
    }),
  ) as Record<ExpenseCategory, Record<number, number>>
  const byYear = mapValues(groupBy(expenses, yearOf), (rows) => sumBy(rows, 'amountCents'))

  const first = minBy(expenses, (e) => e.date)?.date
  const lastExpenseDate = maxBy(expenses, (e) => e.date)?.date ?? null
  const months = first && lastExpenseDate ? monthIndex(lastExpenseDate) - monthIndex(first) + 1 : 0

  return {
    spentCents,
    givenCents,
    feesCents: givenCents - receivedCents,
    receivedCents,
    shortfallCents: spentCents - receivedCents,
    giftCount: gifts.length,
    byCategory,
    years,
    byCategoryAndYear,
    byYear,
    monthlyAverageCents: months ? Math.round(spentCents / months) : 0,
    lastExpenseDate,
    lastGiftDate: maxBy(gifts, (g) => g.date)?.date ?? null,
  }
}

/** One calendar month of spending: `month` is `YYYY-MM`. */
export type MonthlySpend = {month: string; cents: number}

/**
 * Spent per calendar month, oldest first, from the month of the first expense to the month of the
 * last, a month without an expense included at zero: the chart under "Expenses" on `/financials`
 * draws one bar per month, and a missing month would close up the gap it should show.
 *
 * The same span as `monthlyAverageCents`, so the mean of these values is that average (before
 * rounding) and the line the chart draws at the average sits where the bars say it should.
 * Pure, so it has a unit test; the page computes it from the expense rows it already has, and the
 * `get-financials` response is unchanged.
 */
export function spendByMonth(expenses: readonly LedgerExpense[]): MonthlySpend[] {
  if (!expenses.length) return []
  const byMonth = groupBy(expenses, (e) => e.date.slice(0, 7))
  const first = monthIndex(minBy(expenses, (e) => e.date)!.date)
  const last = monthIndex(maxBy(expenses, (e) => e.date)!.date)
  return range(first, last + 1).map((i) => {
    const month = `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`
    return {month, cents: sumBy(byMonth[month] ?? [], 'amountCents')}
  })
}

/** What `get-financials` sends: everything the money pages draw, in one request. */
export type PublicFinancials = {
  summary: LedgerSummary
  /** Every expense, newest first. */
  expenses: LedgerExpense[]
  /** Every gift, newest first, without names. */
  gifts: LedgerGift[]
  /** The members who gave and did not hide it, most recent gift first. */
  donors: PublicDonor[]
}

/**
 * "$718.13" in English, "718,13 $" in French and German: the plain dollar sign in every locale
 * (`narrowSymbol`), as the markdown pages always wrote it, rather than "$US", which is what French
 * gets by default. `wholeDollars` drops ".00" from a round amount, for a gift ("$50" reads as a
 * gift, "$50.00" as an invoice); the accounts keep their cents.
 */
export function formatUsdCents(
  cents: number,
  locale?: string,
  {wholeDollars = false}: {wholeDollars?: boolean} = {},
) {
  const digits = wholeDollars && cents % 100 === 0 ? 0 : 2
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'USD',
    currencyDisplay: 'narrowSymbol',
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(cents / 100)
}

/** An amount rounded to the dollar and written without cents: "$718", for prose. */
export const formatWholeUsd = (cents: number, locale?: string) =>
  formatUsdCents(Math.round(cents / 100) * 100, locale, {wholeDollars: true})

/**
 * A ledger day (`YYYY-MM-DD`) as "4 November 2026", read in UTC so it never shifts by a day.
 *
 * `medium` ("Nov 4, 2026") is for the rows of a table: on a phone the long form took a third of the
 * width and pushed the last column of the gift table out of view.
 */
export function formatLedgerDate(
  date: string,
  locale?: string,
  dateStyle: 'long' | 'medium' = 'long',
) {
  return new Intl.DateTimeFormat(locale, {dateStyle, timeZone: 'UTC'}).format(
    new Date(`${date}T00:00:00Z`),
  )
}
