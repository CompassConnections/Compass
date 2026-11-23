import {defaultLocale, FINANCIALS} from 'common/constants'
import {mapValues} from 'lodash'
import {GuidePage} from 'web/components/doc/guide-page'
import {PageBase} from 'web/components/page-base'
import {SEO} from 'web/components/SEO'
import {loadDocs} from 'web/lib/load-docs'
import {useLocale, useT} from 'web/lib/locale'
import {interpolateDoc, MarkdownDoc} from 'web/lib/markdown-doc'

type Props = {
  /** Every locale's parsed page, keyed by locale code. */
  docs: Record<string, MarkdownDoc>
}

/**
 * What Compass has spent and received. The text is markdown parsed at build time, like `/values`;
 * the amounts are `{spent}`, `{donated}` and `{deficit}` placeholders filled in here from
 * `FINANCIALS`, so the page cannot disagree with the home and about pages.
 */
export const getStaticProps = async () => ({props: {docs: loadDocs('financials')}})

export default function Page({docs}: Props) {
  const t = useT()
  const {locale} = useLocale()
  const doc = docs[locale] ?? docs[defaultLocale]
  // Locale-formatted so the French and German pages keep their decimal comma (718,13 $). Done here
  // rather than at build time because the locale is only known in the browser.
  const format = new Intl.NumberFormat(locale, {minimumFractionDigits: 2, maximumFractionDigits: 2})
  const amounts = mapValues(FINANCIALS.exact, (v) => format.format(v))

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
      <GuidePage doc={interpolateDoc(doc, amounts)} />
    </PageBase>
  )
}
