import {type SpaceSlug} from 'common/spaces'
import {type ReactNode} from 'react'
import {itemTitle, sectionTitle} from 'web/components/widgets/headings'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * "How this space stays vegan": who gets in, how it is kept honest, and who decides who can find
 * you. The exact text is docs/spaces.md §9.3. It says what is true and no more ("we cannot check
 * what anyone eats"), which on a platform that sells transparency reads as a strength.
 *
 * One block, two places: the space's landing page, and the explanation a member reopens from the
 * header of the space directory.
 */
export function SpaceRules(props: {
  space: SpaceSlug
  /** On the landing page, where the reader is not a member yet, the Impact block is about trust. */
  landing?: boolean
  /**
   * Shown under the point about the Verified badge, in a space that has one: the reader's own way
   * to it ("Get verified"), or where their request stands. The directory header passes it for a
   * member; the landing page, read by visitors, passes nothing.
   */
  verifiedAction?: ReactNode
  className?: string
}) {
  const {space, landing, verifiedAction, className} = props
  const t = useT()

  const points: {title: string; text: string; action?: ReactNode}[] =
    space === 'vegan'
      ? [
          {
            title: t('spaces.vegan.rules.entry.title', 'Only vegans get in'),
            text: t(
              'spaces.vegan.rules.entry.text',
              'Your profile has to say you are vegan. If you change that, you leave the space.',
            ),
          },
          {
            title: t('spaces.vegan.rules.honest.title', 'Members keep it honest'),
            text: t(
              'spaces.vegan.rules.honest.text',
              'We cannot check what anyone eats. If someone is not vegan, members can report it.',
            ),
          },
          {
            title: t('spaces.vegan.rules.find.title', 'You decide who can find you'),
            text: t(
              'spaces.vegan.rules.find.text',
              'Meet only vegans, or stay open to everyone on Compass.',
            ),
          },
        ]
      : space === 'covid-conscious'
        ? // docs/covid-conscious-space.md §6.1. It promises no safety: nothing is checked, and it says so.
          [
            {
              title: t(
                'spaces.covid-conscious.rules.entry.title',
                'Only covid-conscious people get in',
              ),
              text: t(
                'spaces.covid-conscious.rules.entry.text',
                'Your profile has to say you take precautions against COVID and other airborne illness. If you change that, you leave the space.',
              ),
            },
            {
              title: t(
                'spaces.covid-conscious.rules.profile.title',
                'Precautions are on the profile',
              ),
              text: t(
                'spaces.covid-conscious.rules.profile.text',
                'Members say which ones they take and what they need in a partner, so you know before you write.',
              ),
            },
            {
              title: t('spaces.covid-conscious.rules.honest.title', 'Members keep it honest'),
              text: t(
                'spaces.covid-conscious.rules.honest.text',
                'We cannot check what anyone does day to day. If someone here takes no precautions, any member can report it.',
              ),
            },
            {
              title: t('spaces.covid-conscious.rules.find.title', 'You decide who can find you'),
              text: t(
                'spaces.covid-conscious.rules.find.text',
                'Meet only covid-conscious people, or stay open to everyone on Compass.',
              ),
            },
          ]
        : [
            {
              title: t('spaces.impact.rules.entry.title', 'Everyone made a commitment'),
              text: t(
                'spaces.impact.rules.entry.text',
                'To join, each member confirms that helping others is a central part of their life, through their work, giving, time, or by preparing to.',
              ),
            },
            {
              title: t('spaces.impact.rules.verified.title', 'Verified means we checked'),
              text: t(
                'spaces.impact.rules.verified.text',
                'A member with the Verified badge showed us proof, in private. Members without it are welcome too; you can choose to see only verified members.',
              ),
              action: verifiedAction,
            },
            {
              title: t('spaces.impact.rules.honest.title', 'Members keep it honest'),
              text: t(
                'spaces.impact.rules.honest.text',
                'If someone does not seem committed to helping others, anyone can report it.',
              ),
            },
            {
              title: t('spaces.impact.rules.find.title', 'You decide who can find you'),
              text: t(
                'spaces.impact.rules.find.text',
                'Meet only people in this space, or stay open to everyone on Compass.',
              ),
            },
          ]

  const title =
    space === 'vegan'
      ? t('spaces.vegan.rules.title', 'How this space stays vegan')
      : space === 'covid-conscious'
        ? t('spaces.covid-conscious.rules.title', 'How this space stays covid-conscious')
        : landing
          ? t('spaces.impact.rules.title_landing', 'Who is in this space, and how we know.')
          : t('spaces.impact.rules.title', 'How this space stays authentic')

  return (
    <div className={className}>
      <h2 className={sectionTitle}>{title}</h2>
      {/* A definition list, not a row of cards: three or four statements of one
          object, each a sentence and its explanation. */}
      <dl
        className={cn(
          'mt-5 grid gap-x-10 gap-y-6',
          points.length === 4 ? 'sm:grid-cols-2' : 'md:grid-cols-3',
        )}
      >
        {points.map((point) => (
          <div key={point.title}>
            <dt className={itemTitle}>{point.title}</dt>
            <dd className="text-fg-muted mt-1.5 text-body">{point.text}</dd>
            {point.action && <dd className="mt-2 text-body">{point.action}</dd>}
          </div>
        ))}
      </dl>
    </div>
  )
}
