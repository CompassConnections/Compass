import {AboutBlock, AboutPart, AboutText} from 'web/components/about/about-layout'
import {useAboutPart} from 'web/components/about/about-parts'
import {useT} from 'web/lib/locale'

/**
 * Part 3: where the account of how Compass works is, and the one question about it that this page
 * answers itself: who can read my profile. It is asked before any other by someone about to write
 * a page about themselves, and no page a visitor sees before signing up answered it.
 *
 * The full account used to be here, as two parts that held almost half the page's words and pushed
 * the answers to "is anyone here", "will it last" and "who answers for it" far down. It is its own
 * page now, `/how-it-works`. A paragraph then summed it up here, one clause a piece (profile,
 * search, score, first message, saved search, spaces); it went on 2026-11-27, because a visitor
 * coming from the home page had just watched those same steps in "How it goes".
 */
export function AboutInShort() {
  const t = useT()
  const part = useAboutPart('how')
  return (
    <AboutPart {...part}>
      <AboutBlock>
        <AboutText>
          {t(
            'about.short.link',
            'Check out [how Compass works](/how-it-works) to learn more about profiles, searches, the compatibility score and our house rules.',
          )}
        </AboutText>
        <AboutText>
          {t(
            'about.short.p2.v2',
            'You choose who can read your profile: only members, or everyone on the web, in which case search engines can index it. You can also give each field its own audience.',
          )}
        </AboutText>
      </AboutBlock>
    </AboutPart>
  )
}
