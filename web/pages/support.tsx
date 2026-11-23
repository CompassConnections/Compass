import {defaultLocale} from 'common/constants'
import {GuidePage} from 'web/components/doc/guide-page'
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
 * How to support Compass, with money or with work. A short page read top to bottom, so it takes the
 * guide template. Markdown parsed at build time, like `/values`.
 */
export const getStaticProps = async () => ({props: {docs: loadDocs('support')}})

export default function Page({docs}: Props) {
  const t = useT()
  const {locale} = useLocale()
  const doc = docs[locale] ?? docs[defaultLocale]

  return (
    <PageBase trackPageView="support" className="col-span-8">
      <SEO
        title={t('support.seo.title', 'Support Compass')}
        description={t(
          'support.seo.description',
          'Ways to help Compass stay free, ad-free and community-owned: donate, write code, translate, or spread the word.',
        )}
        url="/support"
      />
      <GuidePage doc={doc} />
    </PageBase>
  )
}
