import {defaultLocale} from 'common/constants'
import {formatLedgerDate, formatUsdCents, formatWholeUsd, LedgerSummary} from 'common/financials'
import {GuidePage} from 'web/components/doc/guide-page'
import {
  BalanceFigures,
  ExpenseRows,
  ExpensesTable,
  FundingFigures,
  GiftRows,
} from 'web/components/financials/ledger-tables'
import {SupporterList} from 'web/components/financials/supporter-list'
import {PageBase} from 'web/components/page-base'
import {SEO} from 'web/components/SEO'
import {useFinancials} from 'web/hooks/use-financials'
import {loadDocs} from 'web/lib/load-docs'
import {useLocale, useT} from 'web/lib/locale'
import {MarkdownDoc} from 'web/lib/markdown-doc'

type Props = {
  /** Every locale's parsed page, keyed by locale code. */
  docs: Record<string, MarkdownDoc>
}

/**
 * The accounts, line by line (docs/page-roles.md). The text is markdown parsed at build time, like
 * `/values`, and holds prose only: every figure comes from the accounts in the database
 * (`get-financials`), read in the browser, so the page cannot disagree with About or `/donate` and
 * no amount is typed into the three locale files. The figures are components placed under the intro
 * and after their section through `GuidePage`'s `after` slot: the totals by category and year and
 * every expense under "Expenses", the funding figures, every gift and the supporters under
 * "Funding", the balance under "Balance".
 *
 * While the request is in flight the page is its prose alone; if it fails, one line under the intro
 * says so. No figure has a fallback.
 *
 * The sections are found by position, because their ids are slugs of the translated headings: the
 * three locale files keep the same four sections in the same order (`financials-doc.test.ts`).
 */
export const getStaticProps = async () => ({props: {docs: loadDocs('financials')}})

/** The order of the `##` sections in `financials.md` and its translations. */
const EXPENSES = 0
const FUNDING = 1
const BALANCE = 2

export default function Page({docs}: Props) {
  const t = useT()
  const {locale} = useLocale()
  const doc = docs[locale] ?? docs[defaultLocale]
  const {data, failed} = useFinancials()
  const id = (index: number) => doc.sections[index]?.id ?? ''

  return (
    <PageBase trackPageView="financials" className="col-span-8">
      <SEO
        title={t('financials.seo.title', 'Financials')}
        description={t(
          'financials.seo.description',
          'What Compass has spent and received since it started, to the cent.',
        )}
        url="/financials"
      />
      <GuidePage
        doc={doc}
        meta={data ? lastEntries(data.summary, t, locale) : undefined}
        afterLede={
          data ? (
            <Opening summary={data.summary} />
          ) : failed ? (
            <p className="m-0 text-body text-fg-muted">
              {t(
                'financials.failed',
                'The figures could not be loaded just now. Reload the page to try again.',
              )}
            </p>
          ) : undefined
        }
        after={
          data
            ? {
                [id(EXPENSES)]: (
                  <>
                    {data.summary.monthlyAverageCents > 0 && (
                      <p className="mb-0 mt-4 text-body text-fg">
                        {t(
                          'financials.monthly',
                          'On average, Compass has cost {amount} a month since its first bill.',
                          {amount: formatWholeUsd(data.summary.monthlyAverageCents, locale)},
                        )}
                      </p>
                    )}
                    <ExpensesTable summary={data.summary} />
                    <ExpenseRows expenses={data.expenses} />
                  </>
                ),
                [id(FUNDING)]: (
                  <>
                    <FundingFigures summary={data.summary} />
                    <GiftRows gifts={data.gifts} />
                    <SupporterList variant="full" />
                  </>
                ),
                [id(BALANCE)]: <BalanceFigures summary={data.summary} />,
              }
            : undefined
        }
      />
    </PageBase>
  )
}

/**
 * The latest expense and the latest gift, said apart (decided 2026-11-29), so a gift received last
 * week cannot make the expenses look up to date. Either half is left out when its list is empty.
 */
function lastEntries(
  summary: LedgerSummary,
  t: ReturnType<typeof useT>,
  locale: string,
): string | undefined {
  const parts = [
    summary.lastExpenseDate &&
      t('financials.last_expense', 'Last expense recorded: {date}.', {
        date: formatLedgerDate(summary.lastExpenseDate, locale),
      }),
    summary.lastGiftDate &&
      t('financials.last_gift', 'Last gift recorded: {date}.', {
        date: formatLedgerDate(summary.lastGiftDate, locale),
      }),
  ].filter(Boolean)
  return parts.length ? parts.join(' ') : undefined
}

/** Spent, received and the founder's share, in one sentence under the intro. */
function Opening({summary}: {summary: LedgerSummary}) {
  const t = useT()
  const {locale} = useLocale()
  // Locale-formatted so the French and German pages keep their decimal comma (718,13 $).
  const money = (cents: number) => formatUsdCents(cents, locale)
  if (!summary.spentCents) return null
  return (
    <p className="m-0 text-lead/8 text-fg-muted">
      {summary.shortfallCents > 0
        ? t(
            'financials.opening',
            'Since it started, Compass has spent {spent} and received {received} in donations. The founder, Martin Braquet, paid the difference: {shortfall}.',
            {
              spent: money(summary.spentCents),
              received: money(summary.receivedCents),
              shortfall: money(summary.shortfallCents),
            },
          )
        : t(
            'financials.opening_covered',
            'Since it started, Compass has spent {spent} and received {received} in donations.',
            {spent: money(summary.spentCents), received: money(summary.receivedCents)},
          )}
    </p>
  )
}
