import {type ProfileSpace, SPACES} from 'common/spaces'
import {BadgeCheck} from 'lucide-react'
import Link from 'next/link'
import {tag} from 'web/components/widgets/pill'
import {Tooltip} from 'web/components/widgets/tooltip'
import {useT} from 'web/lib/locale'
import {spaceName} from 'web/lib/spaces/labels'
import {cn} from 'web/lib/util/cn'

export * from 'web/lib/spaces/labels'

/**
 * The Verified badge of a verifiable space (docs/spaces.md §5.2). Its tooltip says what was checked
 * and nothing about character.
 */
export function VerifiedBadge(props: {compact?: boolean; className?: string}) {
  const {compact, className} = props
  const t = useT()
  return (
    <Tooltip
      text={t(
        'spaces.verified.tooltip',
        'Compass checked that their work or giving matches what they say.',
      )}
      placement="bottom"
      // `self-center`: a card's name row aligns on the text baseline, and the compact badge is an
      // icon with no text, so its bottom edge sat on the baseline and it rode above the name.
      className="inline-flex shrink-0 self-center align-middle"
    >
      <span
        className={cn(
          'text-success-fg inline-flex items-center gap-1 text-caption font-medium leading-none',
          className,
        )}
        data-testid="space-verified-badge"
      >
        <BadgeCheck className="size-icon-sm" aria-hidden />
        {compact ? (
          <span className="sr-only">{t('spaces.verified.label', 'Verified')}</span>
        ) : (
          t('spaces.verified.label', 'Verified')
        )}
      </span>
    </Tooltip>
  )
}

/**
 * The spaces a member is in, as labels under their name, with the badge beside it where it applies.
 *
 * With `linked`, each label leads to its space's page (2026-11-29): on a profile it was plain text,
 * so a reader who met "Impact space" under a name had no way to learn what it is, and meeting its
 * members is how most people come across a space. The page is the space's own, which names no other
 * space. Not linked inside the home page's story, where the card is a drawing.
 */
export function SpaceLabels(props: {
  spaces: ProfileSpace[] | undefined
  className?: string
  linked?: boolean
  /** Leave the Verified badge out, for a caller that shows it elsewhere (the profile hero, beside
   * the name). */
  hideVerified?: boolean
}) {
  const {spaces, className, linked, hideVerified} = props
  const t = useT()
  if (!spaces?.length) return null
  return (
    <span className={cn('inline-flex flex-wrap items-center gap-x-3 gap-y-1', className)}>
      {spaces.map((space) => (
        <span key={space.space} className="inline-flex items-center gap-1.5">
          {linked ? (
            <Link
              href={SPACES[space.space].href}
              // Hover is a step towards the ink colour, as on a choice pill: the edge and the text
              // darken. No underline: the outline already says it can be pressed.
              className={cn(
                tag,
                'hover:border-fg-subtle hover:text-fg transition-colors duration-(--duration-fast)',
              )}
              data-testid={`space-label-${space.space}`}
            >
              {spaceName(space.space, t)}
            </Link>
          ) : (
            <span className={tag} data-testid={`space-label-${space.space}`}>
              {spaceName(space.space, t)}
            </span>
          )}
          {space.verified && !hideVerified && <VerifiedBadge />}
        </span>
      ))}
    </span>
  )
}
