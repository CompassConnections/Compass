import {AboutContents} from 'web/components/about/about-contents'
import {AboutBlock, AboutText} from 'web/components/about/about-layout'
import {useHowItWorksParts} from 'web/components/how-it-works/how-it-works-parts'
import {pageTitle} from 'web/components/widgets/headings'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * The opening of `/how-it-works`: the title, what the page is for in two sentences, and the table of
 * contents in the margin, as on the about page. It does not list the parts in prose: the table of
 * contents beside it does that.
 *
 * The table of contents is under the text now, in the text column, not in the margin (Martin,
 * 2026-11-28); the about page no longer has one.
 */
export function HowItWorksOpening() {
  const t = useT()
  const parts = useHowItWorksParts()
  return (
    <header>
      <h1 className={cn(pageTitle, 'mb-8 mt-0 max-w-2xl')}>
        {t('how_it_works.title', 'How Compass works')}
      </h1>
      <AboutBlock>
        <AboutText className="text-lead/8">
          {t('how_it_works.lead', "We'll walk you through the full experience, step by step.")}
        </AboutText>
        <div className="mt-2">
          <AboutContents parts={parts} />
        </div>
      </AboutBlock>
    </header>
  )
}
