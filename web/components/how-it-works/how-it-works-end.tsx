import {AboutText} from 'web/components/about/about-layout'
import {SignUpButton} from 'web/components/nav/sidebar'
import {trackSignUpCta} from 'web/hooks/use-signup-cta-visible'
import {useUser} from 'web/hooks/use-user'
import {useT} from 'web/lib/locale'

/**
 * The end of `/how-it-works`: a link back to the about page, for what this page leaves to it, and
 * the same sign-up button the about page and the home page end with. Unsigned, unlike the about
 * page: this is a manual, not a letter.
 */
export function HowItWorksEnd() {
  const t = useT()
  const user = useUser()
  return (
    <footer className="mt-16 border-t border-line pt-10">
      <AboutText className="max-w-xl">
        {t(
          'how_it_works.end.about',
          'Who runs Compass, who pays for it and what it is not good at yet are on the [about page](/about).',
        )}
      </AboutText>
      {/* `null` is signed out; `undefined` is not known yet, and a button that then vanishes for a
          member would be worse than one that arrives a moment late for a visitor. The wrapper
          carries the ref that tells the sidebar its own sign-up button is not needed while this
          one is on screen. */}
      {user === null && (
        <div ref={trackSignUpCta} className="mt-8 sm:w-72">
          <SignUpButton text={t('home.cta.write_profile', 'Write your profile')} />
        </div>
      )}
    </footer>
  )
}
