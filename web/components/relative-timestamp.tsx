import {Placement} from '@floating-ui/react'
import dayjs from 'dayjs'
import relativeTime from 'dayjs/plugin/relativeTime'
import {useIsClient} from 'web/hooks/use-is-client'
import {useLocale, useT} from 'web/lib/locale'
import {shortenedFromNow} from 'web/lib/util/shortenedFromNow'
import {fromNow} from 'web/lib/util/time'

import {DateTimeTooltip} from './widgets/datetime-tooltip'

export function RelativeTimestamp(props: {
  time: number
  className?: string
  placement?: Placement
  shortened?: boolean
}) {
  const {time, className, placement, shortened} = props
  const isClient = useIsClient()
  const {locale} = useLocale()
  const t = useT()
  return (
    <DateTimeTooltip
      className="text-fg-subtle ml-1 whitespace-nowrap"
      time={time}
      placement={placement}
    >
      <span className={className}>
        {isClient ? shortened ? shortenedFromNow(time, t) : fromNow(time, false, t, locale) : <></>}
      </span>
    </DateTimeTooltip>
  )
}

export function RelativeTimestampNoTooltip(props: {
  time: number
  className?: string
  shortened?: boolean
}) {
  const {time, className, shortened} = props
  const isClient = useIsClient()
  const {locale} = useLocale()
  const t = useT()
  return (
    <span className={className}>
      {isClient && (shortened ? shortenedFromNow(time, t) : fromNow(time, false, t, locale))}
    </span>
  )
}

dayjs.extend(relativeTime)
