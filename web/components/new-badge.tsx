import {DAY_MS} from 'common/util/time'
import {cn} from 'web/lib/util/cn'

export function NewBadge(props: {classes: string | undefined; created?: string; days?: number}) {
  const {classes, created, days = 30} = props
  if (created && Date.now() - new Date(created).getTime() > days * DAY_MS) return null
  return (
    <span
      className={cn(
        'absolute z-10 rounded-detail px-1 text-caption text-accent-fg font-semibold tracking-wide shadow-sm',
        classes,
      )}
    >
      new
    </span>
  )
}
