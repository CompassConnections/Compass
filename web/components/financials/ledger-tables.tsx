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
 * with hairlines between rows. Funding and balance are label-and-value pairs, so they are a
 * definition list with no rules between the pairs, only above the total (docs/ui-guidelines.md §3).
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
    'api-hosting': t('financials.category.api_hosting', 'API hosting (Google Cloud)'),
    database: t('financials.category.database', 'Database (Supabase)'),
    'app-stores': t('financials.category.app_stores', 'App store accounts (Apple, Google Play)'),
    'location-data': t('financials.category.location_data', 'Location data (GeoDB)'),
    domain: t('financials.category.domain', 'Domain name'),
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

/** Every expense, one row each, newest first: the line-by-line half of the accounts. */
export function ExpenseRows({expenses}: {expenses: LedgerExpense[]}) {
  const t = useT()
  const money = useMoney()
  const day = useDay()
  const label = useCategoryLabel()
  if (!expenses.length) return null

  return (
    <div className="mt-10">
      <h3 className={cn(itemTitle, 'mb-2 mt-0')}>
        {t('financials.expenses.rows_title', 'Every expense')}
      </h3>
      <div className="overflow-x-auto">
        <table className={tableClass}>
          <thead>
            <tr className={headRow}>
              <th scope="col" className={cn(textCell, 'font-medium')}>
                {t('financials.date', 'Date')}
              </th>
              <th scope="col" className={cn(textCell, 'font-medium')}>
                {t('financials.expenses.receipt', 'Receipt')}
              </th>
              <th scope="col" className={cn(amountCell, 'font-medium')}>
                {t('financials.amount', 'Amount')}
              </th>
            </tr>
          </thead>
          <tbody>
            {expenses.map((e, i) => (
              <tr key={`${e.date}-${i}`} className="border-b border-line">
                <td className={cn(textCell, 'whitespace-nowrap text-fg-muted')}>{day(e.date)}</td>
                {/* The receipt's own words, in English; the category, translated, is under it. */}
                <td className={textCell}>
                  <span className="block">{e.label}</span>
                  <span className="block text-fg-muted">{label(e.category)}</span>
                </td>
                <td className={amountCell}>{money(e.amountCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/** Every gift, one row each, newest first, without names. */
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
      <div className="overflow-x-auto">
        <table className={tableClass}>
          <thead>
            <tr className={headRow}>
              <th scope="col" className={cn(textCell, 'font-medium')}>
                {t('financials.date', 'Date')}
              </th>
              <th scope="col" className={cn(textCell, 'font-medium')}>
                {t('financials.gifts.provider', 'Through')}
              </th>
              <th scope="col" className={cn(amountCell, 'font-medium')}>
                {t('financials.gifts.given', 'Given')}
              </th>
              <th scope="col" className={cn(amountCell, 'font-medium')}>
                {t('financials.gifts.received', 'Received')}
              </th>
            </tr>
          </thead>
          <tbody>
            {gifts.map((g, i) => (
              <tr key={`${g.date}-${i}`} className="border-b border-line">
                <td className={cn(textCell, 'whitespace-nowrap text-fg-muted')}>{day(g.date)}</td>
                <td className={textCell}>{provider(g.provider)}</td>
                <td className={amountCell}>{money(g.givenCents)}</td>
                <td className={amountCell}>{money(g.receivedCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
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
              {row.negative ? `−${money(row.cents)}` : money(row.cents)}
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

/** Spent, received, and the difference, which the founder paid. */
export function BalanceFigures({summary}: {summary: LedgerSummary}) {
  const t = useT()
  const {spentCents, receivedCents, shortfallCents} = summary
  return (
    <Figures
      rows={[
        {label: t('financials.balance.spent', 'Spent'), cents: spentCents},
        {
          label: t('financials.balance.received', 'Received'),
          cents: receivedCents,
          negative: true,
        },
        // Donations have never covered the bills, but the label must not lie the day they do.
        shortfallCents >= 0
          ? {
              label: t('financials.balance.shortfall', 'Shortfall, paid by the founder'),
              cents: shortfallCents,
            }
          : {label: t('financials.balance.surplus', 'Surplus'), cents: -shortfallCents},
      ]}
    />
  )
}
