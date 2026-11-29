import {IS_IOS_APP_PUBLISHED} from 'common/constants'
import {AboutBlock, AboutPart, AboutText} from 'web/components/about/about-layout'
import {useHowItWorksPart} from 'web/components/how-it-works/how-it-works-parts'
import {useT} from 'web/lib/locale'

/**
 * The last part of `/how-it-works`: where Compass runs, in which languages, and the public API. It
 * was the first half of "Where it runs, and how to help" on the about page; the press line and the
 * ways to help stayed there, above the signature.
 */
export function HowItWorksWhere() {
  const t = useT()
  const part = useHowItWorksPart('where')
  return (
    <AboutPart {...part}>
      <AboutBlock>
        {/* Two keys, picked at render, rather than one hedged sentence. The iOS half stops being
            true the moment the App Store listing changes state, and a page that keeps telling
            iPhone users the wrong thing afterwards is worse than the branch. */}
        <AboutText>
          {IS_IOS_APP_PUBLISHED
            ? t(
                'about.where.platforms',
                'Compass runs in any browser, and as an app on Android and on iPhone. All three are the same site with the same account. [Get the app](/download).',
              )
            : t(
                'about.where.platforms_pending',
                'Compass runs in any browser, and as an app on Android. The iPhone app is with Apple for review; until it clears, add Compass to your home screen from Safari and it behaves like an app. [Get the app](/download).',
              )}
        </AboutText>
        <AboutText>
          {t(
            'about.where.languages',
            'The interface is in English, French and German. There is a public API for anyone who wants to build on Compass or show our live stats somewhere else, documented at [api.compassmeet.com](https://api.compassmeet.com).',
          )}
        </AboutText>
      </AboutBlock>
    </AboutPart>
  )
}
