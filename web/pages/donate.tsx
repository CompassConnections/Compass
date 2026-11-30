import {githubSponsorsLink, paypalLink, supportEmail} from 'common/constants'
import {formatWholeUsd} from 'common/financials'
import {buttonClass} from 'web/components/buttons/button'
import {docFrame, docMeasure} from 'web/components/doc/doc-header'
import {SupporterList} from 'web/components/financials/supporter-list'
import {PageBase} from 'web/components/page-base'
import {SEO} from 'web/components/SEO'
import {pageTitle, sectionTitle} from 'web/components/widgets/headings'
import {MarkdownBody} from 'web/components/widgets/markdown-body'
import {useFinancials} from 'web/hooks/use-financials'
import {useLocale, useT} from 'web/lib/locale'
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
 * The figures come from the accounts in the database (`get-financials`), read in the browser, like
 * About and `/financials`. No amount is typed here: while they load, or if the request fails, the
 * intro says what the costs are without the figures and the monthly line is left out.
 *
 * Its role (docs/page-roles.md, docs/money-pages.md): the page to give money, for a reader who has
 * decided. One primary button (Open Collective, which publishes what comes in), then what the reader
 * needs at the moment of paying: what a month costs, the other ways to pay, where the money goes
 * legally, how to put the gift on their profile, and who gave recently. The list of ways to pay
 * lives here and nowhere else; `/contribute` links here.
 */
export default function DonatePage() {
  const t = useT()
  const {locale} = useLocale()
  const {data} = useFinancials()
  const summary = data?.summary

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
            {summary && summary.spentCents > 0
              ? t(
                  'donate.intro.v2',
                  'Compass has no ads, no subscriptions and no salaries. Its only costs are hosting, infrastructure and domains: {spent} so far, of which donations have covered {donated}.',
                  {
                    // Whole dollars in prose; the cents are on /financials.
                    spent: formatWholeUsd(summary.spentCents, locale),
                    donated: formatWholeUsd(summary.receivedCents, locale),
                  },
                )
              : t(
                  'donate.intro_plain',
                  'Compass has no ads, no subscriptions and no salaries. Its only costs are hosting, infrastructure and domains.',
                )}
          </p>
          {summary && summary.monthlyAverageCents > 0 && (
            <p className="mt-4 text-lead/8 text-fg-muted">
              {t('donate.monthly', 'A month of Compass costs about {amount}.', {
                amount: formatWholeUsd(summary.monthlyAverageCents, locale),
              })}
            </p>
          )}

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
          <MarkdownBody className="mt-2 text-small">
            {t(
              'donate.other_ways_to_pay',
              'Other ways to pay: [PayPal]({paypal}) or [GitHub Sponsors]({sponsors}), which needs a GitHub account.',
              {paypal: paypalLink, sponsors: githubSponsorsLink},
            )}
          </MarkdownBody>

          {/* Moved from /contribute (docs/money-pages.md): the legal fact belongs where the money
              changes hands. */}
          <section className="mt-12">
            <h2 className={cn(sectionTitle, 'mb-4 mt-0')}>
              {t('donate.where_title', 'Where your gift goes')}
            </h2>
            <MarkdownBody className="text-fg">
              {t(
                'donate.where_body',
                'Compass is run not for profit but is not a registered association yet, so for now a donation goes to its founder, Martin Braquet, personally, without a tax receipt. So far every dollar has paid for hosting and infrastructure, as [the accounts](/financials) show.',
              )}
            </MarkdownBody>
          </section>

          <section className="mt-12">
            <h2 className={cn(sectionTitle, 'mb-4 mt-0')}>
              {t('donate.profile_title', 'Want it on your profile?')}
            </h2>
            <MarkdownBody className="text-fg">
              {t(
                'donate.profile_body',
                'A gift is not linked to your account on its own. To show it, send us your username: email [{email}](mailto:{email}) from the address you gave with, or write to an [admin](/members). Your profile then shows the supporter badge, and your name joins the list of supporters with your total. It is optional, and you can switch it off at any time in your [settings](/settings).',
                {email: supportEmail},
              )}
            </MarkdownBody>
          </section>

          <SupporterList variant="recent" />

          {/* Through `MarkdownBody`, so the list and its links are drawn as they are on `/contribute`
              and `/financials` (gold dot, underlined link). A hand-built list here had the browser's
              bullets and plain links, on a page meant to sit with those two. */}
          <div className="mt-12 border-t border-line pt-8">
            <MarkdownBody className="text-fg">
              {[
                `- [${t('donate.help_with_work', 'Other ways to help, with your time and skills')}](/contribute)`,
                `- [${t('donate.financials', 'What Compass has spent and received')}](/financials)`,
              ].join('\n')}
            </MarkdownBody>
          </div>
        </div>
      </article>
    </PageBase>
  )
}
