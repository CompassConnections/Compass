import {type PagePart} from 'web/components/about/about-layout'
import {useT} from 'web/lib/locale'

/**
 * The headed parts of `/how-it-works`, in page order: what a member meets, in the order they meet
 * it, then what they control, then where Compass runs. The opening comes before them and has no
 * heading of its own.
 *
 * Six of them were the sub-sections of "How it works, exactly" on the about page, and keep their
 * headings; on a page of their own they are parts, so the table of contents can reach each one.
 * "After the first message" was added on 2026-11-27: the account used to stop at the first message.
 */
export type HowItWorksPartId =
  | 'profile'
  | 'search'
  | 'score'
  | 'message'
  | 'after'
  | 'alert'
  | 'spaces'
  | 'control'
  | 'where'

/**
 * The headings of the parts, in one place because the table of contents repeats them word for word.
 * `control` is linked to from the about page (`/how-it-works#control`): keep the id if the heading
 * changes.
 */
export function useHowItWorksParts(): PagePart<HowItWorksPartId>[] {
  const t = useT()
  return [
    {id: 'profile', title: t('about.how.profile_title', 'Writing a profile')},
    {id: 'search', title: t('about.how.search_title', 'Searching')},
    {id: 'score', title: t('about.how.score_title', 'How people are ranked for you')},
    {id: 'message', title: t('about.how.message_title', 'The first message')},
    {id: 'after', title: t('how_it_works.after.heading', 'After the first message')},
    {id: 'alert', title: t('about.how.alert_title', "If you don't find anyone")},
    {id: 'spaces', title: t('about.how.spaces_title', 'Spaces')},
    {id: 'control', title: t('about.control.heading', 'What you control')},
    {id: 'where', title: t('how_it_works.where.heading', 'Where it runs')},
  ]
}

/** One part's anchor and heading, for the component that renders it. */
export function useHowItWorksPart(id: HowItWorksPartId): PagePart<HowItWorksPartId> {
  return useHowItWorksParts().find((p) => p.id === id)!
}
