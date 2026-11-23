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
 * The current voting members and administrators, linked from the constitution. Markdown parsed at
 * build time, like `/values`; a list this short takes the guide template.
 */
export const getStaticProps = async () => ({props: {docs: loadDocs('members')}})

export default function Page({docs}: Props) {
  const t = useT()
  const {locale} = useLocale()
  const doc = docs[locale] ?? docs[defaultLocale]

  return (
    <PageBase trackPageView="members" className="col-span-8">
      <SEO
        title={t('members.seo.title', 'Members and administrators')}
        description={t(
          'members.seo.description',
          'The current voting members and administrators of Compass.',
        )}
        url="/members"
      />
      <GuidePage doc={doc} />
    </PageBase>
  )
}
