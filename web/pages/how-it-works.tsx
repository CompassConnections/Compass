import {aboutPage} from 'web/components/about/about-layout'
import {HowItWorksControl} from 'web/components/how-it-works/how-it-works-control'
import {HowItWorksEnd} from 'web/components/how-it-works/how-it-works-end'
import {HowItWorksOpening} from 'web/components/how-it-works/how-it-works-opening'
import {HowItWorksSteps} from 'web/components/how-it-works/how-it-works-steps'
import {HowItWorksWhere} from 'web/components/how-it-works/how-it-works-where'
import {PageBase} from 'web/components/page-base'
import {SEO} from 'web/components/SEO'
import {useT} from 'web/lib/locale'

/**
 * How Compass works, in detail: the manual that used to be two parts of the about page ("How it
 * works, exactly" and "What you control", almost half its words), with where Compass runs at the
 * end. The about page keeps two paragraphs of it and links here.
 *
 * Its role (the manual: every rule a member meets, with its reason), and what belongs on home or on
 * the about page instead, are in docs/page-roles.md: read it before adding to this page.
 *
 * Set like the about page, with the same pieces (`web/components/about/about-layout.tsx`): one
 * column of prose, a margin for figures and notes, a short table of contents at the top, and no
 * entrance animation. The parts are listed in `web/components/how-it-works/how-it-works-parts.ts`.
 */
export default function HowItWorks() {
  const t = useT()

  return (
    <PageBase trackPageView={'how it works'}>
      <SEO
        title={t('how_it_works.seo.title', 'How Compass works')}
        description={t(
          'how_it_works.seo.description',
          'How Compass works in detail: the profile, the open directory and its search, the compatibility score, the rules for a first message, saved searches, spaces, and what you control.',
        )}
        url="/how-it-works"
      />

      {/* The same width and padding as the about page. */}
      <div className={aboutPage}>
        <HowItWorksOpening />
        <HowItWorksSteps />
        <HowItWorksControl />
        <HowItWorksWhere />
        <HowItWorksEnd />
      </div>
    </PageBase>
  )
}
