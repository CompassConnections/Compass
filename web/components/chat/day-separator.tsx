import dayjs from 'dayjs'
import {THREAD_STEP_BACK} from 'web/components/chat/chat-message'
import {useIsClient} from 'web/hooks/use-is-client'
import {useLocale, useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'
import {dayLabel} from 'web/lib/util/time'

/**
 * The day, on a row of its own above that day's first message: "Today", "Yesterday", then the date
 * (`dayLabel`). With it a message only needs its time of day (`MessageTime`).
 *
 * Centred, as the one line of a conversation that belongs to neither side.
 */
export function DaySeparator(props: {time: number}) {
  const {time} = props
  const t = useT()
  const {locale} = useLocale()
  const isClient = useIsClient()
  return (
    <div
      className={cn(
        'text-fg-muted text-caption mt-4 mb-1 text-center font-medium first:mt-1',
        THREAD_STEP_BACK,
      )}
      data-testid="conversation-day"
    >
      {/* The reader's own day, as the label is: the ISO string is the UTC day, which is the day
          before for a message sent just after midnight east of Greenwich. */}
      <time dateTime={dayjs(time).format('YYYY-MM-DD')}>
        {isClient && dayLabel(time, t, locale)}
      </time>
    </div>
  )
}
