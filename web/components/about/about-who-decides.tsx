import {githubRepo} from 'common/constants'
import {AboutBlock, AboutPart, AboutText} from 'web/components/about/about-layout'
import {useAboutPart} from 'web/components/about/about-parts'
import {RepoActivity} from 'web/components/about/repo-activity'
import {useT} from 'web/lib/locale'

/**
 * Part 6: who decides. The constitution in a few sentences, with a link to the article that says how
 * one becomes a voting member, where that stands today, one real proposal with its tally, and the
 * activity of the public repository.
 *
 * As it stands (2026-11-28) the part is two paragraphs: the commitment to open source with a link to
 * the proposals, and the public code with the repository's activity in the margin. The ballot
 * (`VoteEvidence`) is no longer shown here, and the paragraphs on the constitution described below
 * are gone; the notes are kept for whoever brings either back.
 *
 * How one became a voting member (five hours of work or $20 a year, a talk with an administrator,
 * approval, then a month's wait) had a paragraph of its own. The constitution has had no voting
 * members since 2026-12-26: all members have equal standing (Article III).
 *
 * The second paragraph said the part a page selling "community governed" would leave out: the
 * constitution kept decisions with the founding maintainer until there were five voting members.
 * Since 2026-12-26 the team makes the decisions (Article IV), and members can veto them (Article V).
 */
export function AboutWhoDecides() {
  const t = useT()
  const part = useAboutPart('decides')
  return (
    <AboutPart {...part}>
      {/* A block of its own so the repository figure hangs beside this paragraph, pulled up by 8px:
          the part's gap between blocks is 24px, and these are two paragraphs of one text, which sit
          16px apart everywhere else on the page. */}
      <AboutBlock aside={<RepoActivity />} className="-mt-2">
        <AboutText>
          {t(
            'about.decides.p5',
            'Members make, comment on and vote on [proposals](/vote), which we consult before making decisions. Anyone can also read our public code, question it or [propose a change]({github}).',
            {github: githubRepo},
          )}
        </AboutText>
      </AboutBlock>
    </AboutPart>
  )
}
