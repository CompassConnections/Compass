import {HeartIcon} from '@heroicons/react/24/outline'
import {useState} from 'react'
import {baseButtonClasses} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Tooltip} from 'web/components/widgets/tooltip'
import {api} from 'web/lib/api'
import {track} from 'web/lib/service/analytics'
import {cn} from 'web/lib/util/cn'

export const ShipButton = (props: {
  targetId1: string
  targetId2: string
  shipped: boolean
  refresh: () => Promise<void>
  className?: string
}) => {
  const {targetId1, targetId2, shipped, refresh, className} = props
  const [isLoading, setIsLoading] = useState(false)

  const like = async () => {
    setIsLoading(true)
    await api('ship-profiles', {
      targetUserId1: targetId1,
      targetUserId2: targetId2,
      remove: shipped,
    })
    track('ship profiles', {
      targetId1,
      targetId2,
      remove: shipped,
    })
    await refresh()
    setIsLoading(false)
  }

  return (
    <Tooltip text={shipped ? 'Undo ship' : 'Ship this match'} noTap>
      <button
        disabled={isLoading}
        className={cn(
          baseButtonClasses,
          'p-2 text-small',
          'text-fg-subtle disabled:text-fg-subtle bg-surface active:bg-page disabled:bg-page border-line dark:border-line rounded-full! border shadow-sm disabled:cursor-not-allowed',
          className,
        )}
        onClick={like}
      >
        <Col className="items-center gap-1">
          <HeartIcon
            className={cn('size-12', shipped && 'fill-accent stroke-accent dark:stroke-accent')}
          />
          <div className="p-3 pb-2 pt-0 text-caption">{shipped ? 'Shipping!' : 'Ship them!'}</div>
        </Col>
      </button>
    </Tooltip>
  )
}
