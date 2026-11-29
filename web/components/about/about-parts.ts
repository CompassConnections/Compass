import {type PagePart} from 'web/components/about/about-layout'
import {useT} from 'web/lib/locale'

/**
 * The seven headed parts of the about page, in page order. The opening comes before them and has no
 * heading of its own; the press line and the ways to help sit under the last hairline, with the
 * signature, and have none either.
 *
 * The manual (how a profile, the search, the score and the first message work, and what you control)
 * is on `/how-it-works`, with its own list in `web/components/how-it-works/how-it-works-parts.ts`.
 */
export type AboutPartId = 'why' | 'how' | 'who' | 'costs' | 'decides' | 'wrong' | 'limits'

/**
 * The headings of the parts, in one place because the table of contents repeats them word for word.
 * Each states what the part holds, as a plain statement or a question.
 */
export function useAboutParts(): PagePart<AboutPartId>[] {
  const t = useT()
  return [
    {id: 'why', title: t('about.why.heading', 'Why I started it')},
    {id: 'how', title: t('about.short.heading', 'How it works')},
    {id: 'who', title: t('about.who.heading', "Who's here")},
    {id: 'costs', title: t('about.costs.heading', 'What it costs and who pays')},
    {id: 'decides', title: t('about.decides.heading', 'Who decides')},
    {id: 'wrong', title: t('about.wrong.heading', 'How safe it is')},
    {id: 'limits', title: t('about.limits.heading', 'What we can improve')},
  ]
}

/** One part's anchor and heading, for the component that renders it. */
export function useAboutPart(id: AboutPartId): PagePart<AboutPartId> {
  return useAboutParts().find((p) => p.id === id)!
}
