import {defaultLocale} from 'common/constants'
import {DocPage} from 'web/components/doc/doc-page'
import {PageBase} from 'web/components/page-base'
import {SEO} from 'web/components/SEO'
import {loadDocs} from 'web/lib/load-docs'
import {useLocale, useT} from 'web/lib/locale'
import {MarkdownDoc} from 'web/lib/markdown-doc'

type Props = {
  /** Every locale's parsed page, keyed by locale code. */
  docs: Record<string, MarkdownDoc>
}

/**
 * The constitution of the Compass community. A document people jump into by article, so it takes
 * `DocPage` and its rail of articles. Markdown parsed at build time, like `/privacy`.
 */
export const getStaticProps = async () => ({props: {docs: loadDocs('constitution')}})

export default function Page({docs}: Props) {
  const t = useT()
  const {locale} = useLocale()
  const doc = docs[locale] ?? docs[defaultLocale]

  return (
    <PageBase trackPageView="constitution" className="col-span-8">
      <SEO
        title={t('constitution.seo.title', 'Constitution')}
        description={t(
          'constitution.seo.description',
          'How Compass is governed: equal members, a member veto, the role of the team and the safeguards against capture.',
        )}
        url="/constitution"
      />
      <DocPage doc={doc} />
    </PageBase>
  )
}
