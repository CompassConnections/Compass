import {defaultLocale} from 'common/constants'
import {formatLedgerDate, LedgerSummary} from 'common/financials'
import {GuidePage} from 'web/components/doc/guide-page'
import {FundingBar} from 'web/components/financials/funding-bar'
import {
  ExpenseRows,
  ExpensesTable,
  FundingFigures,
  GiftRows,
} from 'web/components/financials/ledger-tables'
import {MonthlySpendChart} from 'web/components/financials/monthly-spend-chart'
import {SupporterList} from 'web/components/financials/supporter-list'
import {PageBase} from 'web/components/page-base'
import {SEO} from 'web/components/SEO'
import {MarkdownBody} from 'web/components/widgets/markdown-body'
import {linkClass} from 'web/components/widgets/site-link'
import {useFinancials} from 'web/hooks/use-financials'
import {loadDocs} from 'web/lib/load-docs'
import {useLocale, useT} from 'web/lib/locale'
import {MarkdownDoc} from 'web/lib/markdown-doc'
import {cn} from 'web/lib/util/cn'

type Props = {
  /** Every locale's parsed page, keyed by locale code. */
  docs: Record<string, MarkdownDoc>
}

/** The spreadsheet of cost projections by number of members, the one use it still has. */
const COST_PROJECTIONS =
  'https://docs.google.com/spreadsheets/d/18GJr-xSi_ypkgQIxfwPTMaKgQsfLLTjrZBtYd-TeGbc/edit?usp=sharing'

/**
 * The accounts, line by line (docs/page-roles.md). The text is markdown parsed at build time, like
 * `/values`, and holds prose only: every figure comes from the accounts in the database
 * (`get-financials`), read in the browser, so the page cannot disagree with About or `/donate` and
 * no amount is typed into the three locale files. The figures are components placed after their
 * section through `GuidePage`'s `after` slot: under "Expenses" the spend by month, the totals by
 * category and year, every expense by year and the link to the cost projections (below the tables,
 * since 2026-11-30: it sat between the claim and its evidence); under "Funding" the funding figures
 * and every gift by year; under "Supporters" the list.
 *
 * The balance opens the page as figures (2026-11-30): spent, covered by donations and paid by the
 * founder, to the cent, on the funding bar About draws, with who holds the accounts. It was stated
 * three times before (a sentence under the intro, the funding figures, and a Balance section about
 * 4,000px down). From `xl` it is the page's margin, sticky, with links to the sections under it;
 * below, it follows the intro and the links are left out.
 *
 * While the request is in flight the page is its prose alone; if it fails, one line under the intro
 * says so. No figure has a fallback.
 *
 * The sections are found by position, because their ids are slugs of the translated headings: the
 * three locale files keep the same four sections in the same order (`financials-doc.test.ts`). The
 * supporters' section gets the fixed id `supporters` (`GuidePage`'s `anchors`), which `/donate` and
 * `/contribute` link to in every language.
 *
 * `col-span-10`: the page has two columns from `xl` and needs the room at 1280px. The block is
 * centred in it (`GuidePage`), so it shares the footer's axis like the narrower pages.
 */
export const getStaticProps = async () => ({props: {docs: loadDocs('financials')}})

/** The order of the `##` sections in `financials.md` and its translations. */
const EXPENSES = 0
const FUNDING = 1
const SUPPORTERS = 2

export default function Page({docs}: Props) {
  const t = useT()
  const {locale} = useLocale()
  const doc = docs[locale] ?? docs[defaultLocale]
  const {data, failed} = useFinancials()
  const id = (index: number) => doc.sections[index]?.id ?? ''
  const anchors = {[id(SUPPORTERS)]: 'supporters'}

  return (
    <PageBase trackPageView="financials" className="col-span-10">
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
        anchors={anchors}
        afterLede={
          failed ? (
            <p className="m-0 text-body text-fg-muted">
              {t(
                'financials.failed',
                'The figures could not be loaded just now. Reload the page to try again.',
              )}
            </p>
          ) : undefined
        }
        aside={
          <Summary
            summary={data?.summary}
            links={[EXPENSES, FUNDING, SUPPORTERS].map((i) => ({
              href: `#${anchors[id(i)] ?? id(i)}`,
              title: doc.sections[i]?.title ?? '',
            }))}
          />
        }
        after={
          data
            ? {
                [id(EXPENSES)]: (
                  <>
                    <MonthlySpendChart
                      expenses={data.expenses}
                      averageCents={data.summary.monthlyAverageCents}
                    />
                    <ExpensesTable summary={data.summary} />
                    <ExpenseRows expenses={data.expenses} />
                    <MarkdownBody className="mt-6 max-w-xl text-fg">
                      {t(
                        'financials.projections',
                        'For what it would cost with more members, see [the cost projections by number of members]({url}).',
                        {url: COST_PROJECTIONS},
                      )}
                    </MarkdownBody>
                  </>
                ),
                [id(FUNDING)]: (
                  <>
                    {/* The width of the gift table under it, so "Received" lines up in both. */}
                    <FundingFigures summary={data.summary} />
                    <GiftRows gifts={data.gifts} />
                  </>
                ),
                [id(SUPPORTERS)]: <SupporterList variant="full" />,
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

/**
 * The balance, as figures: spent, covered by donations and paid by the founder, to the cent, on the
 * funding bar, then who holds the accounts. It replaced a sentence under the intro ("Since it
 * started, Compass has spent...") and the Balance section at the bottom of the page (2026-11-30).
 * The figures are left out until they arrive; the links to the sections, beside the text from `xl`
 * only, are not figures and show at once.
 */
function Summary({
  summary,
  links,
}: {
  summary: LedgerSummary | undefined
  links: {href: string; title: string}[]
}) {
  const t = useT()
  return (
    <div className="flex flex-col gap-6">
      {summary && summary.spentCents > 0 && (
        <div>
          <FundingBar summary={summary} cents />
          <p className="mb-0 mt-3 text-small text-fg-muted">
            {t(
              'financials.holder',
              'The founder, Martin Braquet, covers the shortfall and holds the accounts personally until Compass is registered as a non-profit association.',
            )}
          </p>
        </div>
      )}
      <nav
        aria-label={t('financials.contents', 'On this page')}
        className="hidden border-t border-line pt-3 xl:block"
      >
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-small">
          {links.map((l) => (
            <li key={l.href}>
              <a href={l.href} className={cn('text-fg-muted hover:text-fg', linkClass)}>
                {l.title}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
