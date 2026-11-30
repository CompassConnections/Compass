import {
  formatUsdCents,
  formatWholeUsd,
  LedgerExpense,
  MonthlySpend,
  spendByMonth,
} from 'common/financials'
import {maxBy} from 'lodash'
import {useLocale, useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * Spent per calendar month, one bar each, with the monthly average as a line across them: what
 * makes "less than $100 a month" (home, About) checkable at a glance, under "Expenses" on
 * `/financials`. The series comes from the expense rows the page already has (`spendByMonth`), so
 * the `get-financials` response did not change for it, and the line is the summary's own
 * `monthlyAverageCents`, computed over the same span.average on their profile and repl
 *
 * Drawn in HTML, like About's funding bar and the bars of `/stats` (`DistRow`): one series, no axis
 * to read off, so a chart library would bring a frame of ticks and grid for nothing. The bars are
 * `accent-fg`, as the bars of `/stats` (`DistRow`) and About's funding bar are: the accent tone that
 * clears the 3:1 the guidelines ask of a mark that carries meaning, in both themes; the average is
 * a dashed `fg` line, keyed above the plot with its figure, so it is told apart by shape and by
 * label, not by colour alone. Only the first and the last month and each January are labelled; a bar shows
 * its own month and amount on hover. The drawing is `aria-hidden`, and its text alternative is a
 * visually hidden table of every month.
 *
 * The plot's heights are percentages of the largest month, set inline: values known only at run
 * time. Nothing moves, so there is nothing to turn off for `prefers-reduced-motion`.
 */
export function MonthlySpendChart({
  expenses,
  averageCents,
}: {
  expenses: LedgerExpense[]
  averageCents: number
}) {
  const t = useT()
  const {locale} = useLocale()
  const months = spendByMonth(expenses)
  const top = Math.max(maxBy(months, 'cents')?.cents ?? 0, averageCents)
  if (months.length < 2 || !top) return null

  const pct = (cents: number) => (cents / top) * 100
  const monthName = (m: MonthlySpend, style: 'short' | 'long' = 'short') =>
    new Intl.DateTimeFormat(locale, {month: style, year: 'numeric', timeZone: 'UTC'}).format(
      new Date(`${m.month}-01T00:00:00Z`),
    )
  const last = months.length - 1
  // A January gets its year under it, unless it sits so close to the first or the last month,
  // which are labelled in full, that the two labels would run into each other.
  const label = (m: MonthlySpend, i: number) => {
    if (i === 0 || i === last) return monthName(m)
    if (m.month.endsWith('-01') && i >= 3 && last - i >= 3) return m.month.slice(0, 4)
    return null
  }

  return (
    <figure className="mb-0 mt-6">
      <figcaption className="mb-4 max-w-xl text-body text-fg">
        {t(
          'financials.monthly',
          'On average, Compass has cost {amount} a month since its first bill.',
          {amount: formatWholeUsd(averageCents, locale)},
        )}
      </figcaption>

      {/* The key to the dashed line, above the plot rather than on the line: written on the line, at
          its right end, its label covered the top of whichever bar stood there and changed how tall
          it looked. */}
      <p aria-hidden className="mb-2 mt-0 flex items-center justify-end gap-2 text-caption text-fg">
        <span className="w-5 border-t-2 border-dashed border-fg" />
        {t('financials.chart.average', 'Average {amount}', {
          amount: formatWholeUsd(averageCents, locale),
        })}
      </p>

      <div aria-hidden className="relative h-36 sm:h-44">
        <div className="flex h-full items-end gap-0.5 border-b border-line">
          {months.map((m, i) => (
            <div key={m.month} className="group relative flex h-full flex-1 items-end">
              {m.cents > 0 && (
                <div
                  className="relative w-full rounded-t-detail bg-accent-fg"
                  style={{height: `${pct(m.cents)}%`}}
                >
                  {/* The month and its amount on hover. Held inside the figure at both ends, so it
                      never pushes the page sideways. */}
                  <span
                    className={cn(
                      'pointer-events-none absolute bottom-full z-10 mb-1.5 whitespace-nowrap rounded-field bg-surface-inverse px-2 py-1 text-caption text-fg-inverse opacity-0 transition-opacity duration-(--duration-instant) group-hover:opacity-100 motion-reduce:transition-none',
                      i < 2 ? 'left-0' : i > last - 2 ? 'right-0' : 'left-1/2 -translate-x-1/2',
                    )}
                  >
                    {monthName(m, 'long')}: {formatUsdCents(m.cents, locale)}
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* The monthly average, across the bars. Its figure is in the key above the plot. */}
        <div
          className="pointer-events-none absolute inset-x-0 border-t-2 border-dashed border-fg"
          style={{bottom: `${pct(averageCents)}%`}}
        />
      </div>

      <div aria-hidden className="mt-1.5 flex gap-0.5 text-caption text-fg-muted">
        {months.map((m, i) => {
          const text = label(m, i)
          return (
            <div key={m.month} className="relative h-5 flex-1">
              {text && (
                <span
                  className={cn(
                    'absolute top-0 whitespace-nowrap',
                    i === last ? 'right-0' : 'left-0',
                  )}
                >
                  {text}
                </span>
              )}
            </div>
          )
        })}
      </div>

      <table className="sr-only">
        <caption>{t('financials.chart.caption', 'Spent per month, in US dollars')}</caption>
        <thead>
          <tr>
            <th scope="col">{t('financials.chart.month', 'Month')}</th>
            <th scope="col">{t('financials.amount', 'Amount')}</th>
          </tr>
        </thead>
        <tbody>
          {months.map((m) => (
            <tr key={m.month}>
              <th scope="row">{monthName(m, 'long')}</th>
              <td>{formatUsdCents(m.cents, locale)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}
