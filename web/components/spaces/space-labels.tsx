import {type ImpactPath, isSpaceSlug, type ProfileSpace, SPACES} from 'common/spaces'
import {
  BadgeCheck,
  Briefcase,
  HandCoins,
  HeartHandshake,
  type LucideIcon,
  Sprout,
} from 'lucide-react'
import Link from 'next/link'
import {tag} from 'web/components/widgets/pill'
import {Tooltip} from 'web/components/widgets/tooltip'
import {useT} from 'web/lib/locale'
import {pathAbout, pathLabel, spaceName} from 'web/lib/spaces/labels'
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

const PATH_ICONS: Record<ImpactPath, LucideIcon> = {
  work: Briefcase,
  giving: HandCoins,
  time: HeartHandshake,
  preparing: Sprout,
}

/**
 * How a member of the Impact space acts on it, on their card in the space: each path as an icon and
 * its word, then since when (docs/spaces.md §8.1).
 *
 * Marks, not a line of text and not pills (2026-12-03). As text, a lone "Work" or "Time" in medium
 * weight above the bio read as the bio's heading; the icon is what says it is a fact about the
 * person. And the card already ends with a row of outlined pills, its keywords: a second row of the
 * same pills with another meaning would be two things that look like one.
 *
 * The icons take the text's colour, not the accent: a card already has its gold, the compatibility
 * ring, and gold on every card of a list is a tint.
 *
 * Hovering a path says what it means. Not on tap (`noTap`): the card is a link, and a tap opens the
 * profile.
 */
export function ImpactPathMarks(props: {
  paths: ImpactPath[]
  /** "for 4 years", after the paths. */
  since?: string
  className?: string
}) {
  const {paths, since, className} = props
  const t = useT()
  // The years say for how long the paths have been theirs: with no path picked (a member placed in
  // the space who has not chosen yet), "for 4 years" alone is about nothing, so the line is left out.
  if (!paths.length) return null
  const marks = paths.map((path) => {
    const Icon = PATH_ICONS[path]
    return (
      <Tooltip
        key={path}
        text={pathAbout(path, t)}
        placement="bottom"
        noTap
        className="inline-flex items-center gap-1.5 whitespace-nowrap"
        testId={`impact-path-${path}`}
      >
        <Icon className="size-icon-sm shrink-0" strokeWidth={1.75} aria-hidden />
        {pathLabel(path, t)}
      </Tooltip>
    )
  })
  return (
    <span
      className={cn('flex flex-wrap items-center gap-x-4 gap-y-1 font-medium', className)}
      data-testid="people-profile-space-facts"
    >
      {marks.slice(0, -1)}
      {/* The last path and the years wrap as one, so the dot between them never starts a line. */}
      <span className="inline-flex items-center gap-x-2 whitespace-nowrap">
        {marks.at(-1)}
        {!!since && (
          <>
            <span aria-hidden>·</span>
            <span className="font-normal">{since}</span>
          </>
        )}
      </span>
    </span>
  )
}

/**
 * The spaces a member is in, as labels under their name. Where the membership is verified, the
 * Verified badge sits inside that space's label (2026-12-29): beside the name it said "verified"
 * about the person at large, and a reader could take it for an identity or photo check. Inside the
 * label it says what was verified: their place in this space.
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
}) {
  const {className, linked} = props
  const t = useT()
  // A label of a space opened after this build was made is left out, not drawn from a `SPACES`
  // entry it does not have (docs/app-updates.md, "Values a build does not know").
  const spaces = props.spaces?.filter((space) => isSpaceSlug(space.space))
  if (!spaces?.length) return null
  return (
    <span className={cn('inline-flex flex-wrap items-center gap-x-3 gap-y-1', className)}>
      {spaces.map((space) => {
        const name = spaceName(space.space, t)
        const testId = `space-label-${space.space}`
        if (!space.verified) {
          return linked ? (
            <Link
              key={space.space}
              href={SPACES[space.space].href}
              // Hover is a step towards the ink colour, as on a choice pill: the edge and the text
              // darken. No underline: the outline already says it can be pressed.
              className={cn(
                tag,
                'hover:border-fg-subtle hover:text-fg transition-colors duration-(--duration-fast)',
              )}
              data-testid={testId}
            >
              {name}
            </Link>
          ) : (
            <span key={space.space} className={tag} data-testid={testId}>
              {name}
            </span>
          )
        }
        // Verified: one pill holding the space's name and the badge. The badge is a sibling of the
        // link, not part of it, so a tap on it opens its tooltip instead of the space's page. The
        // link reaches the pill's left, top and bottom edges (the negative margins undo the pill's
        // padding), and the edge darkens only while the link itself is hovered.
        return (
          <span
            key={space.space}
            className={cn(
              tag,
              'inline-flex items-center gap-1.5',
              linked &&
                'has-[a:hover]:border-fg-subtle transition-colors duration-(--duration-fast)',
            )}
          >
            {linked ? (
              <Link
                href={SPACES[space.space].href}
                className="hover:text-fg -my-0.5 -ml-2.5 py-0.5 pl-2.5 transition-colors duration-(--duration-fast)"
                data-testid={testId}
              >
                {name}
              </Link>
            ) : (
              <span data-testid={testId}>{name}</span>
            )}
            <VerifiedBadge />
          </span>
        )
      })}
    </span>
  )
}
