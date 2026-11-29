import {discordLink, formLink, githubRepo} from 'common/constants'
import {AboutBlock, AboutText} from 'web/components/about/about-layout'
import {SignUpButton} from 'web/components/nav/sidebar'
import {OUTLET_ORDER, OutletLogo} from 'web/components/press/press-logos'
import {trackSignUpCta} from 'web/hooks/use-signup-cta-visible'
import {useUser} from 'web/hooks/use-user'
import {useT} from 'web/lib/locale'

/**
 * The four outlets on one line, at the small size. The sentence beside them names them; the marks
 * are there so a reader who knows one recognises it.
 *
 * Since 2026-11-28 the sentence no longer names them (Martin: "keep visuals only"): each name was
 * said twice, once in words and once as a mark. A screen reader still gets the four names, from the
 * images' alternative texts.
 */
function PressLine() {
  return (
    <div className="flex items-center gap-2">
      {OUTLET_ORDER.map((id) => (
        <OutletLogo key={id} outlet={id} size="sm" className="w-20 sm:w-24" />
      ))}
    </div>
  )
}

/**
 * The end of the letter, under the last hairline: the press line and the ways to help, then the
 * same sign-up button the home page uses, so sending a visitor to this page does not lose them. A
 * signed-in member has no use for the button and does not see it. The signature and its date are
 * switched off, and kept below as a comment: to bring them back, read the date again with
 * `useAboutLastUpdated()` from `about-opening.tsx`.
 *
 * The press line and the help sentence were a headed part of their own ("Where it runs, and how to
 * help") with the platforms, the languages and the public API. Those three are on `/how-it-works`
 * now; these two are a postscript, and read as one above the name. The four help cards and the
 * share strip of the old page are one sentence with five links; the case for sharing is made on
 * /referrals, where the link goes.
 */
export function AboutSignOff() {
  const t = useT()
  const user = useUser()
  return (
    <footer className="mt-16 border-t border-line pt-10">
      {/* In the page's own text column (`AboutBlock`), not a column of its own width: at 1280px the
          grid squeezes the text column under the 36rem this had, and the two sentences ran about
          100px past every paragraph above them. */}
      <AboutBlock>
        <AboutText>
          {t(
            'about.where.press.v2',
            'Compass has been covered in the press. [Read the coverage](/press).',
          )}
        </AboutText>
        <PressLine />
        <AboutText>
          {t(
            'about.where.help',
            'If you want to help: [join the Discord]({discord}), [donate](/donate), [read the code]({github}) or [tell someone](/referrals) who would like it here.',
            {form: formLink, github: githubRepo, discord: discordLink},
          )}
        </AboutText>
      </AboutBlock>
      {/*<p className="mb-0 mt-10 font-heading text-title font-semibold text-fg">*/}
      {/*  {t('about.signoff.name', 'Martin')}*/}
      {/*</p>*/}
      {/*<p className="mb-0 mt-1 text-small text-fg-muted">*/}
      {/*  {t('about.signoff.line', 'Martin Braquet, founder of Compass. Last updated {date}.', {*/}
      {/*    date,*/}
      {/*  })}*/}
      {/*</p>*/}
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
