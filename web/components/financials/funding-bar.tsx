import {formatUsdCents, formatWholeUsd, LedgerSummary} from 'common/financials'
import {formatWholePercent} from 'common/util/format'
import {useLocale, useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * The funding bar — one stacked bar showing how the total spent breaks down between what members
 * donated and what the founder covered, instead of leaving a reader to do that subtraction from three
 * numbers in a paragraph. Drawn beside "What it costs" on About, at the top of `/financials` (the
 * balance of the accounts, in place of a sentence and a section at the bottom of the page) and beside
 * the button on `/donate`. It was About's `CostsChart` until 2026-11-30, and moved here so the three
 * pages draw one object.
 *
 * Donated and founder-covered are two shares of one measure (dollars spent), not two independent series, so
 * only one of them takes a hue: the accent is "covered by the community", and a neutral grey (`fg-subtle`) is
 * "covered by the founder". The grey was the same accent at 30% until 2026-11-27, the opacity convention
 * `DistRow` uses for its track: at about 1.5:1 on the page it read as the empty track of the bars in the
 * neighbouring figures, so the bar looked like 34% of a goal, and its legend dot nearly vanished in the dark
 * theme. A share that carries meaning is held to 3:1 (docs/ui-guidelines.md). A small flex gap between the two
 * segments keeps them from reading as one continuous bar. Values come from the accounts (`get-financials`), the same
 * request the surrounding prose reads (it was the `FINANCIALS` constant until 2026-11-29), so the bar can never disagree
 * with the sentence beside it. Drawn only once the figures have arrived: the caller passes a summary
 * with something spent, or does not render it.
 *
 * `cents`: the figures to the cent, for `/financials`, which is the accounts; About and `/donate`
 * round to the dollar, as their prose does. The bar itself is `aria-hidden`: the list under it says
 * the same in words.
 */
export function FundingBar({summary, cents}: {summary: LedgerSummary; cents?: boolean}) {
  const t = useT()
  const {locale} = useLocale()
  const usd = (amount: number) =>
    cents ? formatUsdCents(amount, locale) : formatWholeUsd(amount, locale)
  const spent = summary.spentCents
  // What reached Compass, capped at the bill: a share above 100% would draw past the bar.
  const donated = Math.min(summary.receivedCents, spent)
  const deficit = spent - donated
  const donatedPct = Math.round((donated / spent) * 100)
  const deficitPct = 100 - donatedPct

  const rows = [
    {
      label: t('about.costs.chart_donated.v2', 'Covered by donations'),
      amount: donated,
      pct: donatedPct,
      dot: 'bg-accent-fg',
    },
    {
      label: t('about.costs.chart_founder', 'Paid by the founder'),
      amount: deficit,
      pct: deficitPct,
      dot: 'bg-fg-subtle',
    },
  ]

  return (
    <div className="border-t border-line pt-3">
      <p className="m-0 text-small text-fg-muted">
        {t('about.costs.chart_title', 'Spent since launch')}
      </p>
      <p className="mb-3 mt-0 font-heading text-title font-semibold tabular-nums text-fg">
        {usd(spent)}
      </p>
      {/* Widths come from the figures, so they are set inline. `accent-fg`, not `accent`: the bar
          is the data here, and gold on the page is under 3:1 in the light theme. */}
      <div aria-hidden className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full">
        <div className="h-full rounded-full bg-accent-fg" style={{width: `${donatedPct}%`}} />
        <div className="h-full rounded-full bg-fg-subtle" style={{width: `${deficitPct}%`}} />
      </div>
      <dl className="mb-0 mt-3 flex flex-col gap-1.5 text-small">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center gap-2">
            <span aria-hidden className={cn('size-2 shrink-0 rounded-full', row.dot)} />
            <dt className="text-fg-muted">{row.label}</dt>
            <dd className="m-0 ml-auto whitespace-nowrap tabular-nums text-fg">
              {usd(row.amount)} ({formatWholePercent(row.pct, locale)})
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
