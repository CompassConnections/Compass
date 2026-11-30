import {ChevronRightIcon} from '@heroicons/react/24/outline'
import {DONATION_PROVIDER_NAMES} from 'common/donations'
import {
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  formatLedgerDate,
  formatUsdCents,
  LedgerExpense,
  LedgerGift,
  LedgerSummary,
} from 'common/financials'
import {groupBy, sumBy} from 'lodash'
import {ReactNode, useId, useState} from 'react'
import {itemTitle} from 'web/components/widgets/headings'
import {useLocale, useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * The figures of `/financials`, drawn from the accounts in the database (`get-financials`) rather
 * than typed into the three locale files of the page. The markdown keeps the prose; `GuidePage`
 * places these after the section they belong to (its `after` slot). The page renders them only once
 * the figures have arrived, so none of them has a loading state.
 *
 * Two shapes. The expenses and the gifts are lists of rows with several columns, so they are tables
 * with hairlines between rows. Funding is label-and-value pairs, so it is a definition list with no
 * rules between the pairs, only above the total (docs/ui-guidelines.md §3). The balance (spent,
 * received, paid by the founder) left this file on 2026-11-30: it opens the page as the funding bar
 * (`FundingBar`), in place of a section at the bottom.
 *
 * The two ledgers, every expense and every gift, are grouped by year (`ByYear`), each year with its
 * subtotal and the latest one open: "every expense" was 24 rows and grows by about 25 a year.
 */

/** A table cell holding an amount: right-aligned, digits of one width so the columns line up. */
const amountCell = 'whitespace-nowrap py-2.5 pl-4 text-right tabular-nums'
const textCell = 'py-2.5 pr-2'
const tableClass = 'w-full border-collapse text-left text-small text-fg'
const headRow = 'border-b border-line text-fg-muted'

function useMoney() {
  const {locale} = useLocale()
  return (cents: number) => formatUsdCents(cents, locale)
}

function useDay() {
  const {locale} = useLocale()
  // The short month: these are table rows (see `formatLedgerDate`).
  return (date: string) => formatLedgerDate(date, locale, 'medium')
}

function useCategoryLabel() {
  const t = useT()
  const labels: Record<ExpenseCategory, string> = {
    // `.v2` since the category took in the web's hosting (Vercel) beside the API's, 2026-11-30.
    'api-hosting': t('financials.category.api_hosting.v2', 'Hosting (Google Cloud, Vercel)'),
    database: t('financials.category.database', 'Database (Supabase)'),
    'app-stores': t('financials.category.app_stores', 'App store accounts (Apple, Google Play)'),
    'location-data': t('financials.category.location_data', 'Location data (GeoDB)'),
    domain: t('financials.category.domain', 'Domain name'),
  }
  return (c: ExpenseCategory) => labels[c] ?? c
}

/**
 * The category in a word or two, for the column of the expense rows. The receipt's label beside it
 * already names the provider ("Google Cloud 1 month"), so the long label ("Hosting (Google Cloud,
 * Vercel)") said it twice and pushed each row onto a second line. The table by category keeps the
 * long labels: it has no receipt beside them.
 */
function useShortCategoryLabel() {
  const t = useT()
  const labels: Record<ExpenseCategory, string> = {
    'api-hosting': t('financials.category_short.api_hosting.v2', 'Hosting'),
    database: t('financials.category_short.database', 'Database'),
    'app-stores': t('financials.category_short.app_stores', 'App stores'),
    'location-data': t('financials.category_short.location_data', 'Location data'),
    domain: t('financials.category_short.domain', 'Domain name'),
  }
  return (c: ExpenseCategory) => labels[c] ?? c
}

/** Provider names are names, so only "Other" is translated. */
function useProviderLabel() {
  const t = useT()
  const names: Record<string, string> = {
    ...DONATION_PROVIDER_NAMES,
    other: t('financials.provider.other', 'Other'),
  }
  // A lone dash for a gift whose provider was not recorded: an empty-value placeholder.
  return (p: string | null) => (p ? (names[p] ?? p) : '—')
}

/** Every expense, by what it paid for and by year, with the totals. */
export function ExpensesTable({summary}: {summary: LedgerSummary}) {
  const t = useT()
  const money = useMoney()
  const label = useCategoryLabel()
  const {years, byCategory, byCategoryAndYear, byYear, spentCents} = summary

  return (
    <div className="mt-6 overflow-x-auto">
      <table className={tableClass}>
        <caption className="sr-only">
          {t('financials.expenses.caption', 'Expenses by category and by year, in US dollars')}
        </caption>
        <thead>
          <tr className={headRow}>
            <th scope="col" className={cn(textCell, 'font-medium')}>
              {t('financials.expenses.category', 'Paid for')}
            </th>
            {years.map((y) => (
              <th key={y} scope="col" className={cn(amountCell, 'font-medium')}>
                {y}
              </th>
            ))}
            <th scope="col" className={cn(amountCell, 'font-medium')}>
              {t('financials.total', 'Total')}
            </th>
          </tr>
        </thead>
        <tbody>
          {EXPENSE_CATEGORIES.map((c) => (
            <tr key={c} className="border-b border-line">
              <th scope="row" className={cn(textCell, 'font-normal')}>
                {label(c)}
              </th>
              {years.map((y) => (
                <td key={y} className={amountCell}>
                  {money(byCategoryAndYear[c]?.[y] ?? 0)}
                </td>
              ))}
              <td className={amountCell}>{money(byCategory[c] ?? 0)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="font-semibold">
            <th scope="row" className={cn(textCell, 'font-semibold')}>
              {t('financials.total', 'Total')}
            </th>
            {years.map((y) => (
              <td key={y} className={amountCell}>
                {money(byYear[y] ?? 0)}
              </td>
            ))}
            <td className={amountCell}>{money(spentCents)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  )
}

/**
 * A ledger split by calendar year, newest first: a row per year with its subtotal, which opens the
 * year's table. The latest year is open; the earlier ones are folded but stay in the page, so a
 * reader can search for a receipt and a crawler reads every row.
 *
 * The disclosure is `FaqItem`'s (`web/components/faq/faq-item.tsx`): a button with `aria-expanded`,
 * a `grid-template-rows` collapse rather than unmounting, and `inert` on the folded rows so the
 * keyboard does not walk into them. No shared widget held that pattern for anything but a question
 * and its markdown answer, so it is repeated here for a table.
 */
function ByYear<Row extends {date: string}>({
  rows,
  totalLabel,
  subtotal,
  children,
}: {
  rows: Row[]
  /** What the subtotal is: "Total" for the expenses, "Received" for the gifts. */
  totalLabel: string
  subtotal: (rows: Row[]) => number
  /** The table of one year's rows. */
  children: (rows: Row[]) => ReactNode
}) {
  const money = useMoney()
  const baseId = useId()
  const byYear = groupBy(rows, (r) => r.date.slice(0, 4))
  const years = Object.keys(byYear).sort((a, b) => b.localeCompare(a))
  const [open, setOpen] = useState<string[]>(years.slice(0, 1))
  const toggle = (year: string) =>
    setOpen((o) => (o.includes(year) ? o.filter((y) => y !== year) : [...o, year]))

  return (
    <div className="border-t border-line">
      {years.map((year) => {
        const isOpen = open.includes(year)
        const panelId = `${baseId}-${year}`
        return (
          <div key={year} className="border-b border-line">
            <button
              type="button"
              onClick={() => toggle(year)}
              aria-expanded={isOpen}
              aria-controls={panelId}
              // No focus classes: globals.css gives every button a 2px outline with a 2px offset.
              className="group flex w-full items-baseline gap-2 rounded-detail py-3 text-left text-small"
            >
              <ChevronRightIcon
                aria-hidden
                strokeWidth={2}
                className={cn(
                  'size-icon-sm shrink-0 self-center text-fg-muted transition-[color,rotate] duration-(--duration-fast) ease-out group-hover:text-fg motion-reduce:transition-none',
                  isOpen && 'rotate-90 text-fg',
                )}
              />
              <span className="font-semibold text-fg">{year}</span>
              <span className="ml-auto text-fg-muted">{totalLabel}</span>
              <span className="whitespace-nowrap font-semibold tabular-nums text-fg">
                {money(subtotal(byYear[year]))}
              </span>
            </button>
            <div
              id={panelId}
              role="region"
              aria-label={year}
              className={cn(
                'grid transition-[grid-template-rows] duration-(--duration-base) ease-out motion-reduce:transition-none',
                isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
              )}
            >
              {/* The clipper: the row collapses to zero height, so it hides the overflow. */}
              <div className="overflow-hidden">
                <div className="overflow-x-auto pb-3" inert={!isOpen}>
                  {children(byYear[year])}
                </div>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}

/** A row of a year's table: a hairline under each but the last, which the year's own rule closes. */
const bodyRow = 'border-b border-line last:border-b-0'

/**
 * Every expense, one row each, newest first, by year: the line-by-line half of the accounts.
 *
 * One line a row: the date, the receipt's words, what it paid for (short), the amount. On a phone
 * the column for the category is left out and the category goes under the receipt, as before.
 * `table-fixed` with set widths, so the columns of two open years line up.
 */
export function ExpenseRows({expenses}: {expenses: LedgerExpense[]}) {
  const t = useT()
  const money = useMoney()
  const day = useDay()
  const label = useShortCategoryLabel()
  if (!expenses.length) return null

  return (
    <div className="mt-10">
      <h3 className={cn(itemTitle, 'mb-2 mt-0')}>
        {t('financials.expenses.rows_title', 'Every expense')}
      </h3>
      <ByYear
        rows={expenses}
        totalLabel={t('financials.total', 'Total')}
        subtotal={(rows) => sumBy(rows, 'amountCents')}
      >
        {(rows) => (
          <table className={cn(tableClass, 'table-fixed')}>
            <thead>
              <tr className={headRow}>
                <th scope="col" className={cn(textCell, 'w-24 font-medium sm:w-28')}>
                  {t('financials.date', 'Date')}
                </th>
                <th scope="col" className={cn(textCell, 'font-medium')}>
                  {t('financials.expenses.receipt', 'Receipt')}
                </th>
                <th scope="col" className={cn(textCell, 'hidden w-32 font-medium sm:table-cell')}>
                  {t('financials.expenses.category', 'Paid for')}
                </th>
                <th scope="col" className={cn(amountCell, 'w-20 font-medium sm:w-24')}>
                  {t('financials.amount', 'Amount')}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((e, i) => (
                <tr key={`${e.date}-${i}`} className={bodyRow}>
                  <td className={cn(textCell, 'whitespace-nowrap text-fg-muted')}>{day(e.date)}</td>
                  {/* The receipt's own words, in English; the category, translated, beside it, or
                      under it on a phone. */}
                  <td className={textCell}>
                    <span className="block">{e.label}</span>
                    <span className="block text-fg-muted sm:hidden">{label(e.category)}</span>
                  </td>
                  <td className={cn(textCell, 'hidden text-fg-muted sm:table-cell')}>
                    {label(e.category)}
                  </td>
                  <td className={amountCell}>{money(e.amountCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </ByYear>
    </div>
  )
}

/** Every gift, one row each, newest first, by year, without names. */
export function GiftRows({gifts}: {gifts: LedgerGift[]}) {
  const t = useT()
  const money = useMoney()
  const day = useDay()
  const provider = useProviderLabel()
  if (!gifts.length) return null

  return (
    <div className="mt-10">
      <h3 className={cn(itemTitle, 'mb-2 mt-0')}>
        {t('financials.gifts.rows_title', 'Every gift')}
      </h3>
      <ByYear
        rows={gifts}
        totalLabel={t('financials.gifts.received', 'Received')}
        subtotal={(rows) => sumBy(rows, 'receivedCents')}
      >
        {(rows) => (
          <table className={cn(tableClass, 'table-fixed')}>
            <thead>
              <tr className={headRow}>
                <th scope="col" className={cn(textCell, 'w-24 font-medium sm:w-28')}>
                  {t('financials.date', 'Date')}
                </th>
                <th scope="col" className={cn(textCell, 'font-medium')}>
                  {t('financials.gifts.provider', 'Through')}
                </th>
                <th scope="col" className={cn(amountCell, 'w-20 font-medium sm:w-24')}>
                  {t('financials.gifts.given', 'Given')}
                </th>
                <th scope="col" className={cn(amountCell, 'w-20 font-medium sm:w-24')}>
                  {t('financials.gifts.received', 'Received')}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((g, i) => (
                <tr key={`${g.date}-${i}`} className={bodyRow}>
                  <td className={cn(textCell, 'whitespace-nowrap text-fg-muted')}>{day(g.date)}</td>
                  <td className={textCell}>{provider(g.provider)}</td>
                  <td className={amountCell}>{money(g.givenCents)}</td>
                  <td className={amountCell}>{money(g.receivedCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </ByYear>
    </div>
  )
}

/** Label-and-value pairs, the last one the total, set apart by a rule. */
function Figures({rows}: {rows: {label: string; cents: number; negative?: boolean}[]}) {
  const money = useMoney()
  return (
    <dl className="mb-0 mt-6 text-small text-fg">
      {rows.map((row, i) => {
        const total = i === rows.length - 1
        return (
          <div
            key={row.label}
            className={cn(
              'flex items-baseline justify-between gap-4 py-1.5',
              total && 'mt-1.5 border-t border-line pt-3 font-semibold',
            )}
          >
            <dt className={total ? 'text-fg' : 'text-fg-muted'}>{row.label}</dt>
            <dd className="m-0 whitespace-nowrap tabular-nums">
              {/* No sign on nothing: "−$0.00" read like a rounding artefact. */}
              {row.negative && row.cents > 0 ? `−${money(row.cents)}` : money(row.cents)}
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

/** What givers paid, what the payment providers kept, and what reached Compass. */
export function FundingFigures({summary}: {summary: LedgerSummary}) {
  const t = useT()
  const {givenCents, feesCents, receivedCents, giftCount} = summary
  return (
    <Figures
      rows={[
        {label: t('financials.funding.given', 'Given by donors'), cents: givenCents},
        {
          label: t('financials.funding.fees', 'Kept by the payment providers'),
          cents: feesCents,
          negative: true,
        },
        {
          label: t('financials.funding.received', 'Received, in {count} gifts', {count: giftCount}),
          cents: receivedCents,
        },
      ]}
    />
  )
}
