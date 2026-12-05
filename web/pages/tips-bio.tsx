import {defaultLocale} from 'common/constants'
import {useRouter} from 'next/router'
import {GuidePage} from 'web/components/doc/guide-page'
import {PageBase} from 'web/components/page-base'
import {SEO} from 'web/components/SEO'
import {loadBioGuide} from 'web/lib/load-docs'
import {useLocale, useT} from 'web/lib/locale'
import {MarkdownDoc} from 'web/lib/markdown-doc'

type Props = {
  /** Every locale's parsed guide, keyed by locale code. */
  docs: Record<string, MarkdownDoc>
}

/**
 * How to write a bio. Linked from the "Tips" disclosure of the bio editor
 * (`web/components/bio/editable-bio.tsx`), which adds `?fromSignup=true` during sign-up. That is
 * the web, where the link opens a tab; the native app shows the guide on the form's own page
 * (`useBioGuideInPlace`).
 *
 * Markdown parsed at build time, like `/values`, so the text is in the served HTML. The last `##`
 * section of each file is the sample bio (`sampleLast` on `GuidePage`).
 */
export const getStaticProps = async () => ({props: {docs: loadBioGuide()}})

export default function TipsBioPage({docs}: Props) {
  const t = useT()
  const {locale} = useLocale()
  const router = useRouter()
  const doc = docs[locale] ?? docs[defaultLocale]

  // Opened from the sign-up form: the guide alone, without the app's navigation, so nothing on it
  // leads away from a half-finished sign-up.
  if (router.query.fromSignup === 'true') return <GuidePage doc={doc} sampleLast showBack />

  return (
    <PageBase trackPageView="tips-bio" className="col-span-8">
      <SEO
        title={t('tips_bio.seo.title', 'Writing your bio')}
        description={t(
          'tips_bio.seo.description',
          'What makes a Compass bio worth reading: say what you do, say who you would like to hear from, and give people something to answer.',
        )}
        url="/tips-bio"
      />
      <GuidePage doc={doc} sampleLast />
    </PageBase>
  )
}
