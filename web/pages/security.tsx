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
 * How to report a vulnerability in the platform. A short page read top to bottom, so it takes the
 * guide template. Markdown parsed at build time, like `/values`; it used to be JSX with every
 * sentence behind a `t('security.…')` key.
 *
 * Two things about `public/md/security.md` that are deliberate:
 *  - `/security` is where members guess "safety" lives, so the cross-link to `/safety` goes above
 *    the fold, in the intro, rather than in a footer — this page is for vulnerability reports and
 *    is no use to someone worried about the person they are talking to.
 *  - That cross-link is set as a quote (the accent rule `MarkdownBody` gives a blockquote) rather
 *    than a bordered card: it is an aside to the reader, and a box above the intro outweighed the
 *    page.
 */
export const getStaticProps = async () => ({props: {docs: loadDocs('security')}})

export default function SecurityPage({docs}: Props) {
  const t = useT()
  const {locale} = useLocale()
  const doc = docs[locale] ?? docs[defaultLocale]

  return (
    <PageBase trackPageView="security" className="col-span-8">
      <SEO
        title={t('security.seo.title', 'Security')}
        description={t(
          'security.seo.description',
          'Report security vulnerabilities to the Compass team',
        )}
        url="/security"
      />
      <GuidePage doc={doc} />
    </PageBase>
  )
}
