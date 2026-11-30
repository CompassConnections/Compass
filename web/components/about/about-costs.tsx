import {formatWholeUsd, LedgerSummary} from 'common/financials'
import {AboutBlock, AboutFigure, AboutPart, AboutText} from 'web/components/about/about-layout'
import {useAboutPart} from 'web/components/about/about-parts'
import {useFinancials} from 'web/hooks/use-financials'
import {useLocale, useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * The funding bar beside "What it costs" — one stacked bar showing how the total spent breaks down between
 * what members donated and what the founder covered, instead of leaving a reader to do that subtraction
 * from three numbers in a paragraph.
 *
 * Donated and founder-covered are two shares of one measure (dollars spent), not two independent series, so
 * only one of them takes a hue: the accent is "covered by the community", and a neutral grey (`fg-subtle`) is
 * "covered by the founder". The grey was the same accent at 30% until 2026-11-27, the opacity convention
 * `DistRow` uses for its track: at about 1.5:1 on the page it read as the empty track of the bars in the
 * neighbouring figures, so the bar looked like 34% of a goal, and its legend dot nearly vanished in the dark
 * theme. A share that carries meaning is held to 3:1 (docs/ui-guidelines.md). A small flex gap between the two
 * segments keeps them from reading as one continuous bar. Values come from the accounts (`get-financials`), the same
 * request the surrounding prose reads (it was the `FINANCIALS` constant until 2026-11-29), so the bar can never disagree
 * with the sentence beside it. Drawn only once the figures have arrived.
 */
function CostsChart({summary}: {summary: LedgerSummary}) {
  const t = useT()
  const {locale} = useLocale()
  const usd = (cents: number) => formatWholeUsd(cents, locale)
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
    <AboutFigure>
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
              <dd className="m-0 ml-auto tabular-nums text-fg">
                {usd(row.amount)} ({row.pct}%)
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </AboutFigure>
  )
}

/**
 * Part 5: what Compass costs and who pays. The whole budget, the share donations covered against
 * what the founder paid, and the promise that hosting is paid whatever comes in, with the monthly
 * figure: a number is what makes the promise checkable.
 *
 * Figures come from the accounts (`get-financials`, read in the browser like the member numbers of
 * "Who is here"), so this part, the chart and /financials cannot quote three different numbers.
 * No amount is typed in code: while they load, or if the request fails, the first paragraph takes
 * its wording without figures and the chart is left out.
 *
 * It comes before "Who decides?", right after who is here: "will it last" is the second of the
 * doubts a visitor brings, after "is anyone here".
 */
export function AboutCosts() {
  const t = useT()
  const {locale} = useLocale()
  const part = useAboutPart('costs')
  const {data} = useFinancials()
  const summary = data && data.summary.spentCents > 0 ? data.summary : undefined
  return (
    <AboutPart {...part}>
      <AboutBlock aside={summary ? <CostsChart summary={summary} /> : undefined}>
        <AboutText>
          {summary
            ? t(
                'about.costs.p1.v3',
                'Since it launched, Compass has spent {spent} on hosting, and donations covered {donated}. There is no marketing budget, and there are no investors with profit incentives to repay.',
                {
                  spent: formatWholeUsd(summary.spentCents, locale),
                  donated: formatWholeUsd(summary.receivedCents, locale),
                },
              )
            : t(
                'about.costs.p1_plain',
                'Compass spends on hosting, and donations cover part of it. There is no marketing budget, and there are no investors with profit incentives to repay.',
              )}
        </AboutText>
        <AboutText>
          {t(
            'about.costs.p2.v2',
            "Martin pays to keep the platform alive (less than $100 a month), regardless of the donations. If you spend a lot of time writing your profile, it won't be for nothing!",
          )}
        </AboutText>
        <AboutText>
          {t(
            'about.costs.p3',
            'Our [financials](/financials) are public. If you want to share the bill, [you can donate](/donate).',
          )}
        </AboutText>
      </AboutBlock>
    </AboutPart>
  )
}
