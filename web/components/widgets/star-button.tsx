import {BookmarkIcon} from '@heroicons/react/24/outline'
import {Profile} from 'common/profiles/profile'
import {useEffect, useState} from 'react'
import {buttonClass} from 'web/components/buttons/button'
import {Tooltip} from 'web/components/widgets/tooltip'
import {api} from 'web/lib/api'
import {useT} from 'web/lib/locale'
import {track} from 'web/lib/service/analytics'
import {cn} from 'web/lib/util/cn'

export const StarButton = (props: {
  targetProfile: Profile
  isStarred: boolean
  refresh: () => Promise<void>
  hideTooltip?: boolean
  className?: string
  size?: string
  onPointerDown?: () => void
}) => {
  const {
    targetProfile,
    refresh,
    hideTooltip,
    className,
    size = 'size-icon-lg',
    onPointerDown,
  } = props
  const targetId = targetProfile.user_id
  const [isStarred, setIsStarred] = useState(props.isStarred)
  const t = useT()

  useEffect(() => {
    setIsStarred(props.isStarred)
  }, [props.isStarred])

  const star = async () => {
    setIsStarred(!isStarred)
    await api('star-profile', {
      targetUserId: targetId,
      remove: isStarred,
    }).catch(() => {
      setIsStarred(isStarred)
    })
    track('star profile', {
      targetId,
      remove: isStarred,
    })
    await refresh()
  }

  const button = (
    <button
      data-testid="star-profile-button"
      className={cn(
        'border border-line-control',
        buttonClass('xs', 'none'),
        isStarred
          ? 'bg-accent-soft border-accent/30 text-accent-fg'
          : 'bg-surface border-line-control text-fg-subtle hover:border-accent hover:bg-accent-soft',
        className,
      )}
      onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
        e.preventDefault()
        star()
      }}
      onPointerDown={onPointerDown}
    >
      <BookmarkIcon className={cn(size, isStarred && 'fill-accent')} />
    </button>
  )

  if (hideTooltip) return button

  return (
    <Tooltip
      text={
        isStarred
          ? t('star_button.unsave', 'Unsave profile')
          : t('star_button.save', 'Save profile')
      }
      noTap
    >
      {button}
    </Tooltip>
  )
}
