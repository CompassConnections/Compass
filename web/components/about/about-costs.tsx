import {formatWholeUsd, LedgerSummary} from 'common/financials'
import {AboutBlock, AboutFigure, AboutPart, AboutText} from 'web/components/about/about-layout'
import {useAboutPart} from 'web/components/about/about-parts'
import {FundingBar} from 'web/components/financials/funding-bar'
import {useFinancials} from 'web/hooks/use-financials'
import {useLocale, useT} from 'web/lib/locale'

/**
 * The funding bar beside "What it costs", in the margin. The bar itself is shared with `/financials`
 * and `/donate` (`FundingBar`, which was this file's `CostsChart` until 2026-11-30, and keeps its
 * history in its comment); About rounds it to the dollar, as its prose does.
 */
function CostsChart({summary}: {summary: LedgerSummary}) {
  return (
    <AboutFigure>
      <FundingBar summary={summary} />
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
