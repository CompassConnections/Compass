import {ArrowUpRightIcon} from '@heroicons/react/24/outline'
import {defaultLocale} from 'common/constants'
import Link from 'next/link'
import {buttonClass} from 'web/components/buttons/button'
import {GuidePage} from 'web/components/doc/guide-page'
import {PageBase} from 'web/components/page-base'
import {SEO} from 'web/components/SEO'
import {loadDocs} from 'web/lib/load-docs'
import {useLocale, useT} from 'web/lib/locale'
import {MarkdownDoc} from 'web/lib/markdown-doc'
import {cn} from 'web/lib/util/cn'

type Props = {
  /** Every locale's parsed page, keyed by locale code. */
  docs: Record<string, MarkdownDoc>
}

/**
 * How to support Compass, with money or with work. A short page read top to bottom, so it takes the
 * guide template. Markdown parsed at build time, like `/values`.
 *
 * It was `/support` until 2026-11-28 (Martin). On most sites that address is the help centre, and
 * this page asks for donations and work: the App Store listing already had to warn against using it
 * as the support URL (docs/app-store-listing.md). `/support` redirects here (`web/next.config.ts`,
 * and `web/pages/support.tsx` for the apps, where no redirect runs). The translation keys keep
 * their `support.` prefix, and the title is still "Support Compass".
 *
 * Each half ends in a visible next step (2026-11-30): a `secondary` button to `/donate` under
 * "Donate", and one to the task list under "Help with your time". No `primary` here: the primary
 * action is on `/donate`. The buttons are placed after their section by `GuidePage`'s `after` slot,
 * which finds the sections by position, like `/financials`: the three locale files keep the same
 * three sections in the same order. The ways to help are rows between hairlines (`listRows`), each
 * saying how to start.
 */
export const getStaticProps = async () => ({props: {docs: loadDocs('contribute')}})

/** The task list on ClickUp, also linked from the markdown. */
const TASK_LIST = 'https://sharing.clickup.com/90181043445/l/h/6-901810339879-1/bbfd32f4f4bf64b'

/** The order of the `##` sections in `contribute.md` and its translations. */
const DONATE = 0
const HELP = 1

export default function Page({docs}: Props) {
  const t = useT()
  const {locale} = useLocale()
  const doc = docs[locale] ?? docs[defaultLocale]

  return (
    <PageBase trackPageView="contribute" className="col-span-8">
      <SEO
        title={t('support.seo.title', 'Support Compass')}
        description={t(
          'support.seo.description',
          'Ways to help Compass stay free, ad-free and community-owned: donate, write code, translate, or spread the word.',
        )}
        url="/contribute"
      />
      <GuidePage
        doc={doc}
        listRows
        after={{
          [doc.sections[DONATE]?.id ?? '']: (
            <Link href="/donate" className={cn(buttonClass('md', 'secondary'), 'mt-6 w-fit')}>
              {t('support.donate_button', 'Donate')}
            </Link>
          ),
          [doc.sections[HELP]?.id ?? '']: (
            <a
              href={TASK_LIST}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(buttonClass('md', 'secondary'), 'mt-6 w-fit gap-2')}
            >
              {t('support.tasks_button', 'Open the task list')}
              {/* It leaves for ClickUp, in a new tab. */}
              <ArrowUpRightIcon aria-hidden className="size-icon-sm" strokeWidth={2} />
              <span className="sr-only">{t('donate.new_tab', '(opens in a new tab)')}</span>
            </a>
          ),
        }}
      />
    </PageBase>
  )
}
