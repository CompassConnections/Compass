import {defaultLocale, supportedLocales} from 'common/constants'
import fs from 'fs'
import Link from 'next/link'
import path from 'path'
import {buttonClass} from 'web/components/buttons/button'
import {ClosingBand} from 'web/components/doc/closing-band'
import {DocPage} from 'web/components/doc/doc-page'
import {PageBase} from 'web/components/page-base'
import {SEO} from 'web/components/SEO'
import {useLocale, useT} from 'web/lib/locale'
import {MarkdownDoc, parseDoc} from 'web/lib/markdown-doc'

type Props = {
  /** Every locale's parsed values page, keyed by locale code. */
  docs: Record<string, MarkdownDoc>
}

/**
 * What Compass stands for, gathered from the about page, the FAQ, the constitution and the terms
 * into one page that refusals and moderation notices can point at ("does this seem unaligned with
 * our values?"). Markdown parsed at build time, like `/safety` — see `/privacy` for why.
 *
 * Values only: the rules that follow from them live in the terms' "Community standards" section
 * (`web/public/md/terms.md`), which the closing band links to. The band is JSX rather than a last
 * `##` in the markdown so it stays out of the rail: it is where the page sends you next, not a
 * seventh value. Keep rules out of this page, or they
 * drift from the terms and from `web/components/house-rules.tsx`.
 */
export const getStaticProps = async () => {
  const dir = path.join(process.cwd(), 'public', 'md')
  const docs: Record<string, MarkdownDoc> = {}

  for (const locale of supportedLocales) {
    const file =
      locale === defaultLocale ? path.join(dir, 'values.md') : path.join(dir, locale, 'values.md')
    // A locale without its own translation falls back to English at render time rather than failing
    // the build.
    if (!fs.existsSync(file)) continue
    docs[locale] = parseDoc(fs.readFileSync(file, 'utf-8'))
  }

  if (!docs[defaultLocale]) throw new Error(`Missing ${path.join(dir, 'values.md')}`)

  return {props: {docs}}
}

export default function ValuesPage({docs}: Props) {
  const t = useT()
  const {locale} = useLocale()
  const doc = docs[locale] ?? docs[defaultLocale]

  return (
    <PageBase trackPageView="values" className="col-span-8">
      <SEO
        title={t('values.seo.title', 'Our values')}
        description={t(
          'values.seo.description',
          'What Compass stands for: the six values behind every feature and every rule.',
        )}
        url="/values"
      />
      <DocPage
        doc={doc}
        meta={t('values.updated', 'Last updated: December 10, 2026')}
        footer={
          <ClosingBand
            title={t('values.rules.title', 'The rules that follow')}
            text={t(
              'values.rules.text',
              'Values are only as real as what happens when they are broken. The rules, their consequences and how to contest a decision are in the terms.',
            )}
          >
            {/* The href is a translation key: section anchors derive from the translated heading
                (see `slugify` in `web/lib/markdown-doc.ts`), so each locale's terms has its own. */}
            <Link
              href={t('terms.community_standards.href', '/terms#community-standards')}
              className={buttonClass('md', 'primary')}
            >
              {t('values.rules.read', 'Read the rules')}
            </Link>
            <Link href="/contact" className={buttonClass('md', 'secondary')}>
              {t('values.rules.contact', 'Contact us')}
            </Link>
          </ClosingBand>
        }
      />
    </PageBase>
  )
}
