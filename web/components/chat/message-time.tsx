import {useIsClient} from 'web/hooks/use-is-client'
import {useLocale} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'
import {formatClockTime} from 'web/lib/util/time'

/**
 * When a message was sent, as a time of day ("14:32"). The day is on the row above the day's
 * messages (`DaySeparator`).
 *
 * It was the age of the message ("1h", "3d"): two messages minutes apart read the same, and an old
 * one said how long ago without saying when. That label had the full date and time in a tooltip on
 * hover. This one has none: the tooltip would repeat the day row and the time beside it, add only
 * the seconds, and it opened over the bubble next to it.
 */
export function MessageTime(props: {time: number; className?: string}) {
  const {time, className} = props
  const isClient = useIsClient()
  const {locale} = useLocale()
  return (
    <time
      dateTime={new Date(time).toISOString()}
      // `fg-muted`: at caption size `fg-subtle` falls just under AA (docs/ui-guidelines.md).
      className={cn('text-fg-muted text-caption ml-1 whitespace-nowrap', className)}
    >
      {isClient && formatClockTime(time, locale)}
    </time>
  )
}
