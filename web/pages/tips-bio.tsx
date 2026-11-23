import {defaultLocale, MIN_BIO_LENGTH} from 'common/constants'
import {useRouter} from 'next/router'
import {GuidePage} from 'web/components/doc/guide-page'
import {PageBase} from 'web/components/page-base'
import {SEO} from 'web/components/SEO'
import {loadDocs} from 'web/lib/load-docs'
import {useLocale, useT} from 'web/lib/locale'
import {MarkdownDoc} from 'web/lib/markdown-doc'

type Props = {
  /** Every locale's parsed guide, keyed by locale code. */
  docs: Record<string, MarkdownDoc>
}

/**
 * How to write a bio. Linked from the "Tips" disclosure of the bio editor
 * (`web/components/bio/editable-bio.tsx`), which adds `?fromSignup=true` during sign-up.
 *
 * Markdown parsed at build time, like `/values`, so the text is in the served HTML. The last `##`
 * section of each file is the sample bio (`sampleLast` on `GuidePage`). `{minBioLength}` in the text
 * is the bio length a member needs before starting a conversation (docs/first-messages.md), filled
 * in here so the guide cannot drift from the rule.
 */
export const getStaticProps = async () => ({
  props: {
    docs: loadDocs('tips-bio', (md) => md.replaceAll('{minBioLength}', String(MIN_BIO_LENGTH))),
  },
})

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
