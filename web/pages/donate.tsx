import {FINANCIALS} from 'common/constants'
import {buttonClass} from 'web/components/buttons/button'
import {docFrame, docMeasure} from 'web/components/doc/doc-header'
import {PageBase} from 'web/components/page-base'
import {SEO} from 'web/components/SEO'
import {pageTitle} from 'web/components/widgets/headings'
import {MarkdownBody} from 'web/components/widgets/markdown-body'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

const OPEN_COLLECTIVE_DONATE = 'https://opencollective.com/compass-connection/donate'

/**
 * A short intro and a link out to Open Collective, in the frame the markdown pages use
 * (`docFrame`), so it sits with `/contribute` and `/financials`.
 *
 * The page used to embed Open Collective's donation form in an iframe. The form brings its own blue
 * buttons and typeface and cannot be restyled from outside, so most of the page looked like another
 * site. Paying happens on Open Collective either way; the page now says what the money is for and
 * sends the reader there.
 *
 * The figures come from `FINANCIALS`, like the home strip, the about page and `/financials`.
 */
export default function DonatePage() {
  const t = useT()

  return (
    <PageBase trackPageView={'donate'} className="col-span-8">
      <SEO
        title={t('donate.seo.title', 'Donate')}
        description={t('donate.seo.description', 'Donate to support Compass')}
        url={`/donate`}
      />
      <article className={cn(docFrame, 'max-w-6xl')}>
        <div className={docMeasure}>
          <h1 className={cn(pageTitle, 'mb-5')}>{t('donate.title', 'Donate')}</h1>
          <p className="text-lead/8 text-fg-muted">
            {t(
              'donate.intro',
              'Compass has no ads, no subscriptions and no salaries. Its only costs are hosting, infrastructure and domains: ${spent} so far, of which donations have covered ${donated}.',
              {spent: FINANCIALS.spent, donated: FINANCIALS.donated},
            )}
          </p>

          <a
            href={OPEN_COLLECTIVE_DONATE}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(buttonClass('lg', 'primary'), 'mt-8 w-fit')}
          >
            {t('donate.button', 'Donate on Open Collective')}
          </a>
          <p className="mt-4 text-small text-fg-muted">
            {t(
              'donate.note',
              'Opens in a new tab. Open Collective takes the payment and publishes what comes in and what is spent.',
            )}
          </p>

          {/* Through `MarkdownBody`, so the list and its links are drawn as they are on `/contribute`
              and `/financials` (gold dot, underlined link). A hand-built list here had the browser's
              bullets and plain links, on a page meant to sit with those two. */}
          <div className="mt-12 border-t border-line pt-8">
            <MarkdownBody className="text-fg">
              {[
                `- [${t('donate.other_ways', 'Other ways to give, with money or with work')}](/contribute)`,
                `- [${t('donate.financials', 'What Compass has spent and received')}](/financials)`,
              ].join('\n')}
            </MarkdownBody>
          </div>
        </div>
      </article>
    </PageBase>
  )
}
