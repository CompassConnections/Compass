import {useEffect, useState} from 'react'
import {useIsClient} from 'web/hooks/use-is-client'
import {useLocale, useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'
import {formatClockTime} from 'web/lib/util/time'

// A send usually takes well under a second. Past this it is slow enough to say so.
const SLOW_SEND_MS = 3000

/**
 * When a message was sent, as a time of day ("14:32"). The day is on the row above the day's
 * messages (`DaySeparator`).
 *
 * It was the age of the message ("1h", "3d"): two messages minutes apart read the same, and an old
 * one said how long ago without saying when. That label had the full date and time in a tooltip on
 * hover. This one has none: the tooltip would repeat the day row and the time beside it, add only
 * the seconds, and it opened over the bubble next to it.
 *
 * A message on its way (`sending`) has its time from the start, as if it were sent. On a slow
 * connection that would be claiming too much, so after `SLOW_SEND_MS` it reads "Sending…" until the
 * message is stored.
 */
export function MessageTime(props: {time: number; sending?: boolean; className?: string}) {
  const {time, sending, className} = props
  const isClient = useIsClient()
  const {locale} = useLocale()
  const t = useT()
  const [isSlow, setIsSlow] = useState(false)
  useEffect(() => {
    if (!sending) return
    const timeout = setTimeout(() => setIsSlow(true), SLOW_SEND_MS)
    return () => {
      clearTimeout(timeout)
      setIsSlow(false)
    }
  }, [sending])
  return (
    <time
      dateTime={new Date(time).toISOString()}
      // `fg-muted`: at caption size `fg-subtle` falls just under AA (docs/ui-guidelines.md).
      className={cn('text-fg-muted text-caption relative ml-1 whitespace-nowrap', className)}
    >
      {isClient && (
        <span className={cn(isSlow && 'invisible')}>{formatClockTime(time, locale)}</span>
      )}
      {/* Over the time, which keeps its place: the label is wider, and beside a long message on a phone
          it took the difference from the bubble. Out to the left, the free side of a sent message. */}
      {isSlow && (
        <span className="absolute right-0 bottom-0">{t('messages.sending', 'Sending…')}</span>
      )}
    </time>
  )
}
