import {InformationCircleIcon} from '@heroicons/react/24/outline'
import {Tooltip} from 'web/components/widgets/tooltip'
import {useLocale, useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * How many members a /stats chart's percentages are out of — a small info icon at the right of the
 * chart's title, that says "Based on 554 members" on hover or tap (or Enter, from the keyboard).
 *
 * It used to sit directly under each card's title, in two wordings ("826 shared", "of 826 who shared")
 * and two colours. That is the second thing the eye reads, and it is not what the card is about: the
 * base is a footnote that qualifies the percentages for whoever wants to check them. So it became one
 * wording, at footnote size, pinned to the foot of every card. Even there, a sentence under every chart
 * was a row of identical lines across the page, and it left a gap above it in the shorter columns of a
 * group. Now it is out of sight altogether, behind an icon for the reader who goes looking for it.
 *
 * A button, not a bare icon: the tooltip opens on tap (there is no hover on a phone) and from the keyboard, and
 * the sentence is the button's accessible name, so a screen reader hears it without opening anything.
 * `fg-subtle` at rest so it recedes beside the title, `fg-muted` when pointed at.
 */
export function StatBaseNote({count, className}: {count: number; className?: string}) {
  const t = useT()
  const {locale} = useLocale()
  const text = t('stats.based_on', 'Based on {count} members', {
    count: count.toLocaleString(locale),
  })
  return (
    <Tooltip text={text} className={cn('inline-flex shrink-0', className)}>
      <button
        type="button"
        aria-label={text}
        className="-m-1 inline-flex cursor-help rounded-full p-1 text-fg-subtle transition-colors hover:text-fg-muted focus-visible:text-fg-muted"
      >
        <InformationCircleIcon className="size-icon-sm" aria-hidden />
      </button>
    </Tooltip>
  )
}

/**
 * The title of one chart on /stats with its base beside it: the title on the left, the info icon on
 * the right edge. Without a `base` it is the title alone.
 */
export function StatTitleRow({
  title,
  base,
  as: Heading = 'h3',
  className,
  titleClassName,
}: {
  title: string
  base?: number
  as?: 'h3' | 'h4'
  /** Spacing of the row; the title's own type comes from `titleClassName`. */
  className?: string
  titleClassName?: string
}) {
  return (
    <div className={cn('flex items-center justify-between gap-3', className)}>
      <Heading className={titleClassName}>{title}</Heading>
      {base !== undefined && <StatBaseNote count={base} />}
    </div>
  )
}
