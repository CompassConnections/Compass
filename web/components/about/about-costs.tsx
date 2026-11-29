import {FINANCIALS} from 'common/constants'
import {AboutBlock, AboutFigure, AboutPart, AboutText} from 'web/components/about/about-layout'
import {useAboutPart} from 'web/components/about/about-parts'
import {useT} from 'web/lib/locale'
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
 * segments keeps them from reading as one continuous bar. Values come from `FINANCIALS`, the same constant the surrounding prose and
 * the home-page strip read from, so the bar can never disagree with the sentence beside it.
 */
function CostsChart() {
  const t = useT()
  const {spent, donated, deficit} = FINANCIALS
  const donatedPct = Math.round((donated / spent) * 100)
  const deficitPct = 100 - donatedPct

  const rows = [
    {
      label: t('about.costs.chart_donated', 'Donated'),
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
          ${spent}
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
                ${row.amount} ({row.pct}%)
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
 * Figures come from `FINANCIALS`, so this part, the chart and /financials cannot quote three
 * different numbers.
 *
 * It comes before "Who decides?", right after who is here: "will it last" is the second of the
 * doubts a visitor brings, after "is anyone here".
 */
export function AboutCosts() {
  const t = useT()
  const part = useAboutPart('costs')
  return (
    <AboutPart {...part}>
      <AboutBlock aside={<CostsChart />}>
        <AboutText>
          {t(
            'about.costs.p1',
            'Since it launched, Compass has spent ${spent} on hosting and donations covered ${donated}. There is no marketing budget, and there are no investors with profit incentives to repay.',
            {spent: FINANCIALS.spent, donated: FINANCIALS.donated, deficit: FINANCIALS.deficit},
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
