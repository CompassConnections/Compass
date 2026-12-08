import {ArrowUpRightIcon} from '@heroicons/react/24/outline'
import {githubSponsorsLink, paypalLink, supportEmail} from 'common/constants'
import {DEFAULT_DONATION_USD, donationUrl} from 'common/donations'
import {formatWholeUsd} from 'common/financials'
import {aboutColumns} from 'web/components/about/about-layout'
import {buttonClass} from 'web/components/buttons/button'
import {docFrame, docMeasure} from 'web/components/doc/doc-header'
import {FundingBar} from 'web/components/financials/funding-bar'
import {SupporterList} from 'web/components/financials/supporter-list'
import {PageBase} from 'web/components/page-base'
import {SEO} from 'web/components/SEO'
import {pageTitle, sectionTitle} from 'web/components/widgets/headings'
import {MarkdownBody} from 'web/components/widgets/markdown-body'
import {useFinancials} from 'web/hooks/use-financials'
import {useUser} from 'web/hooks/use-user'
import {useLocale, useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * A short intro and a link out to where the gift is paid, in the frame the markdown pages use
 * (`docFrame`), so it sits with `/contribute` and `/financials`.
 *
 * The page used to embed Open Collective's donation form in an iframe. The form brings its own blue
 * buttons and typeface and cannot be restyled from outside, so most of the page looked like another
 * site. Paying happens on Open Collective either way; the page now says what the money is for and
 * sends the reader there.
 *
 * The figures come from the accounts in the database (`get-financials`), read in the browser, like
 * About and `/financials`. No amount is typed here: while they load, or if the request fails, the
 * funding bar, the monthly cost and the row of supporters are left out, and the intro, which names
 * no figure, reads the same either way.
 *
 * Its role (docs/page-roles.md, docs/money-pages.md): the page to give money, for a reader who has
 * decided. One primary button (a Stripe payment link, by card, which keeps only the card fee and
 * opens on `DEFAULT_DONATION_USD`, an amount the donor can change), then what the reader
 * needs at the moment of paying: what a month costs, beside the button as a suggested amount; where
 * the money goes legally, in the note under the button, so a donor who clicks has read it; the other
 * ways to pay; how to put the gift on their profile. The list of ways to pay lives here and nowhere
 * else; `/contribute` links here.
 *
 * The button was Open Collective until 2026-12-08. Its fiscal host keeps 10% of every gift on top of
 * the payment fee, and suggests a tip for its own platform at checkout: of a $105 gift, $89.98
 * arrived. It had the button because it publishes what comes in, which `/financials` now does from
 * our own accounts. It is off the page: its one reason to stay was paying by card, which the button
 * now does. Not PayPal for the button either: a PayPal.Me link asks the donor for a PayPal account.
 *
 * Layout (2026-11-30): About's two columns (`aboutColumns`), centred on the footer's axis. From `xl`
 * the margin holds the funding bar and the row of recent supporters, sticky; below `xl` the bar sits
 * between the intro and the button, and the supporters under the ways to pay. They are drawn twice,
 * once per place, and CSS shows one: the two places are in different parts of the column.
 */
export default function DonatePage() {
  const t = useT()
  const {locale} = useLocale()
  const {data} = useFinancials()
  const summary = data?.summary
  const bar = summary && summary.spentCents > 0 ? <FundingBar summary={summary} /> : null
  const supporters = <SupporterList variant="recent" />

  return (
    <PageBase trackPageView={'donate'} className="col-span-10">
      <SEO
        title={t('donate.seo.title', 'Donate')}
        description={t('donate.seo.description', 'Donate to support Compass')}
        url={`/donate`}
      />
      {/* 36 + 3 + 16 = 55rem from `xl`, plus 2rem of padding a side (`aboutPage`'s width); one
          36rem column below, so the block is centred at every width. */}
      <article className={cn(docFrame, 'max-w-160 xl:max-w-236')}>
        <div className={aboutColumns}>
          <div className={cn(docMeasure, 'xl:col-start-1 xl:row-start-1')}>
            <h1 className={cn(pageTitle, 'mb-5')}>{t('donate.title', 'Donate')}</h1>
            {/* No figure here: the bar beside or under it says what was spent and covered, and the
                same figures in a sentence above it read twice. */}
            <p className="text-lead/8 text-fg-muted">
              {t(
                'donate.intro_plain',
                'Compass has no ads, no subscriptions and no salaries. Its only costs are hosting, infrastructure and domains.',
              )}
            </p>

            {bar && <div className="mt-8 xl:hidden">{bar}</div>}

            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
              <a
                href={donationUrl(DEFAULT_DONATION_USD)}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(buttonClass('lg', 'primary'), 'w-fit gap-2')}
              >
                {t('donate.button.v2', 'Donate')}
                {/* It leaves for another site, in a new tab: the one place the guidelines want an
                    arrow. Said in words to a screen reader. */}
                <ArrowUpRightIcon aria-hidden className="size-icon-sm" strokeWidth={2} />
                <span className="sr-only">{t('donate.new_tab', '(opens in a new tab)')}</span>
              </a>
              {summary && summary.monthlyAverageCents > 0 && (
                <p className="m-0 text-body text-fg-muted">
                  {t('donate.monthly', 'A month of Compass costs about {amount}.', {
                    amount: formatWholeUsd(summary.monthlyAverageCents, locale),
                  })}
                </p>
              )}
            </div>
            {/* The legal fact at the button (2026-11-30): it was a section below, which a donor
                who clicks never reads. Moved from /contribute on 2026-11-29 (docs/money-pages.md):
                it belongs where the money changes hands. The sentence on Open Collective taking the
                payment and publishing it left with the button (2026-12-08). */}
            {/*<MarkdownBody className="mt-4 text-small">*/}
            {/*  {t(*/}
            {/*    'donate.note.v3',*/}
            {/*    'Until Compass is a registered association, a gift goes to its founder, Martin Braquet, personally, without a tax receipt. So far every dollar has paid for hosting and infrastructure, as [the accounts](/financials) show.',*/}
            {/*  )}*/}
            {/*</MarkdownBody>*/}
            <MarkdownBody className="mt-2 text-small">
              {t('donate.other_ways_to_pay', 'Other ways to pay: [GitHub Sponsors]({sponsors}).', {
                paypal: paypalLink,
                sponsors: githubSponsorsLink,
              })}
            </MarkdownBody>

            <div className="mt-8 xl:hidden">{supporters}</div>

            <ProfileSection />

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

          <aside className="hidden min-w-0 xl:col-start-2 xl:row-start-1 xl:block">
            {/* Level with the intro: the title's height above it. */}
            <div className="flex flex-col gap-6 xl:sticky xl:top-8 xl:mt-24">
              {bar}
              <div className="border-t border-line pt-3">{supporters}</div>
            </div>
          </aside>
        </div>
      </article>
    </PageBase>
  )
}

/**
 * "Want it on your profile?" A gift is not linked to an account on its own. A signed-in member gets
 * one link that opens an email to the support address with their username already in it; a guest
 * keeps the whole explanation, since they may give first and sign up later.
 */
function ProfileSection() {
  const t = useT()
  const user = useUser()
  const mailto = user
    ? `mailto:${supportEmail}?subject=${encodeURIComponent(
        t('donate.profile_mail_subject', 'My gift on my profile'),
      )}&body=${encodeURIComponent(
        t(
          'donate.profile_mail_body',
          'Hello, please link my gift to my Compass account. My username is {username}.',
          {username: user.username},
        ),
      )}`
    : undefined

  return (
    <section className="mt-12">
      <h2 className={cn(sectionTitle, 'mb-4 mt-0')}>
        {t('donate.profile_title', 'Want it on your profile?')}
      </h2>
      <MarkdownBody className="text-fg">
        {mailto
          ? t(
              'donate.profile_member',
              'A gift is not linked to your account on its own. [Email us your username]({mailto}) from the address you gave with, and your profile shows the supporter badge. You can switch it off in your [settings](/settings).',
              {mailto},
            )
          : t(
              'donate.profile_body',
              'A gift is not linked to your account on its own. To show it, send us your username: email [{email}](mailto:{email}) from the address you gave with, or write to an [admin](/members). Your profile then shows the supporter badge, and your name joins the list of supporters with your total. It is optional, and you can switch it off at any time in your [settings](/settings).',
              {email: supportEmail},
            )}
      </MarkdownBody>
    </section>
  )
}
