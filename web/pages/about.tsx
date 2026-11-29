import {type PublicSpotlight} from 'common/profiles/spotlights'
import {AboutAccountability} from 'web/components/about/about-accountability'
import {AboutCosts} from 'web/components/about/about-costs'
import {AboutFounder} from 'web/components/about/about-founder'
import {AboutInShort} from 'web/components/about/about-in-short'
import {aboutPage} from 'web/components/about/about-layout'
import {AboutLimits} from 'web/components/about/about-limits'
import {AboutOpening} from 'web/components/about/about-opening'
import {AboutSignOff} from 'web/components/about/about-sign-off'
import {AboutWhoDecides} from 'web/components/about/about-who-decides'
import {AboutWhoIsHere} from 'web/components/about/about-who-is-here'
import {PageBase} from 'web/components/page-base'
import {SEO} from 'web/components/SEO'
import {getMemberRow, HOME_REVALIDATE_SECONDS} from 'web/lib/home/home-data'
import {useT} from 'web/lib/locale'

/**
 * The row of members in "Who is here" is picked on the server, as the home page's is, and rebuilt on
 * the same timer: a face picked in the browser would flash in after the text. Only the row: the
 * figures of the page are read live in the browser from `/stats`, as before.
 */
export const getStaticProps = async () => ({
  props: {row: await getMemberRow()},
  revalidate: HOME_REVALIDATE_SECONDS,
})

/**
 * The about page: a letter with evidence (docs/ui-redesign-plan.md, phase 6, "The about page").
 *
 * Its role, and what belongs on home or on `/how-it-works` instead, are in docs/page-roles.md: read
 * it before adding to this page or moving something off it.
 *
 * Home makes a visitor want to join in thirty seconds. This page is for the one who clicked "About"
 * to check before giving an evening to a profile: who is behind Compass, is anyone here, will it
 * last, who answers for it. It is short, about 1,300 words: how the product works in detail, and
 * what a member controls, are on `/how-it-works`, which this page sums up in two paragraphs and
 * links to.
 *
 * One column of prose in the first person, signed and dated, with the real objects set in the
 * margin beside it: the founder's portrait, the members' figures, the accounts, the repository's
 * activity, and a row of members who agreed to be shown (a ballot with its tally was among them
 * until 2026-11-28). The opening, seven headed parts of
 * deliberately unequal length, and the sign-off, one component each under `web/components/about/`.
 * No card grids, no icon beside each heading, and nothing animates in on scroll: the shape of the
 * old page, more than its words, was what made it read as generated.
 */
export default function About({row}: {row: PublicSpotlight[]}) {
  const t = useT()

  return (
    <PageBase trackPageView={'about'}>
      <SEO
        title={t('about.seo.title', 'About')}
        // Its own description since 2026-11-29: it was the site's, so a search engine saw About as a
        // copy of home, and About's own subject was in no snippet (docs/positioning.md §6).
        description={t(
          'about.seo.description.v2',
          'Who runs Compass, who is on it, what it costs and who pays, who decides, and what it does not do well yet. A letter from its founder.',
        )}
        url="/about"
      />

      {/* Centred in the page column, and no wider than the text column, its margin and the gutter
          between them (the columns are set in `about-layout.tsx`). */}
      <div className={aboutPage}>
        <AboutOpening />
        <AboutFounder />
        <AboutInShort />
        {/* `?? []`: a page built before the row existed has no such prop. */}
        <AboutWhoIsHere row={row ?? []} />
        <AboutCosts />
        <AboutWhoDecides />
        <AboutAccountability />
        <AboutLimits />
        <AboutSignOff />
      </div>
    </PageBase>
  )
}
