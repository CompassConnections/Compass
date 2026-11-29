import {AboutBlock, AboutText} from 'web/components/about/about-layout'
import {pageTitle} from 'web/components/widgets/headings'
import {useProfileWords} from 'web/hooks/use-profile-words'
import {useLocale, useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * The day the text of the about page was last revised. Change it with the copy: the page is signed
 * and dated like a letter, and a date that moves by itself would say nothing.
 */
export const ABOUT_LAST_UPDATED = new Date('2026-11-27T00:00:00Z')

/** The date in the reader's language. UTC, so the server and the browser print the same day. */
export function useAboutLastUpdated() {
  const {locale} = useLocale()
  return ABOUT_LAST_UPDATED.toLocaleDateString(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

/**
 * The opening: what Compass is. The title, then the working explanation as the opening paragraphs,
 * with the table of contents in the margin. No band of numbers: each figure appears further down, in
 * the sentence it proves. No heading of its own, so it is not in the table of contents either.
 *
 * The last sentence of the third paragraph used to list what the page covers. It was a table of
 * contents in prose beside the real one, and it went (2026-11-27).
 *
 * The table of contents in the margin went the day after (2026-11-28): see the note in the markup.
 */
export function AboutOpening() {
  const t = useT()
  const words = useProfileWords()
  return (
    <header>
      <h1 className={cn(pageTitle, 'mb-8 mt-0 max-w-2xl')}>
        {t('about.opening.title', 'At the heart of Compass')}
      </h1>
      {/* The date is in the signature, where a letter is dated; it was here as well. */}
      {/* No contents list beside the opening any more (Martin, 2026-11-28): the page is a letter of
          about 700 words in seven parts, a minute's scroll, and the list took 40% of a phone's
          first screen and was taller than the opening it sat beside. The parts keep their
          anchors, so links from other pages still land. `/how-it-works`, the manual, keeps its own. */}
      <AboutBlock>
        <AboutText className="text-lead/8">
          {t(
            'about.opening.p1',
            'Compass is a place to find a life partner and close friends, searchable by shared values.',
          )}
        </AboutText>
        {/* "Long" with its number, read live; without the figure (missing, or under its floor)
            the sentence stands on "long" alone. */}
        <AboutText>
          {words
            ? t(
                'about.opening.p2_words',
                'Members write long profiles ({words} words on average) and ask each other plainly whether the lives they want would fit. It is free, with no ads and no paid tier.',
                {words},
              )
            : t(
                'about.opening.p2',
                'Members write long profiles and ask each other plainly whether the lives they want would fit. It is free, with no ads and no paid tier.',
              )}
        </AboutText>
      </AboutBlock>
    </header>
  )
}
