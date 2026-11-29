import {BookmarkIcon} from '@heroicons/react/24/outline'
import {Profile} from 'common/profiles/profile'
import {useEffect, useState} from 'react'
import toast from 'react-hot-toast'
import {buttonClass} from 'web/components/buttons/button'
import {Tooltip} from 'web/components/widgets/tooltip'
import {api} from 'web/lib/api'
import {useT} from 'web/lib/locale'
import {track} from 'web/lib/service/analytics'
import {cn} from 'web/lib/util/cn'

/**
 * Saving a profile to your people, and taking it back: the state, the request and the toast that
 * says how it went. Shared by `StarButton` and by the menu of the profile panel beside a chat, which
 * offers the same action as a menu item.
 */
export const useStarProfile = (
  targetProfile: Profile,
  initiallyStarred: boolean,
  refresh: () => Promise<void>,
) => {
  const targetId = targetProfile.user_id
  const [isStarred, setIsStarred] = useState(initiallyStarred)
  const t = useT()

  useEffect(() => {
    setIsStarred(initiallyStarred)
  }, [initiallyStarred])

  const star = async () => {
    setIsStarred(!isStarred)
    // Says what happened once the server has agreed. The icon alone was the only answer, and from the
    // card's press menu on a phone there is no icon on screen to change.
    let failed = false
    await api('star-profile', {
      targetUserId: targetId,
      remove: isStarred,
    }).catch(() => {
      failed = true
      setIsStarred(isStarred)
    })
    if (failed) {
      toast.error(
        isStarred
          ? t('star_button.unsave_failed', 'Could not remove this profile from your saved people.')
          : t('star_button.save_failed', 'Could not save this profile.'),
      )
    } else {
      toast.success(
        isStarred
          ? t('star_button.unsaved', 'Removed from saved people')
          : t('star_button.saved', 'Saved to your people'),
      )
    }
    track('star profile', {
      targetId,
      remove: isStarred,
    })
    await refresh()
  }

  return {isStarred, star}
}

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
  const t = useT()
  const {isStarred, star} = useStarProfile(targetProfile, props.isStarred, refresh)

  const button = (
    <button
      data-testid="star-profile-button"
      className={cn(
        // The `quiet` button itself, as Card and Share beside it and the hide and message buttons on a
        // card: one hairline ring, `text-fg`, the same gold hover and the same transition
        // (docs/ui-guidelines.md, "Controls in one row share one label colour"). It was written out
        // by hand with a border and `fg-subtle`, which made it 38px and grey beside 36px ink ones.
        buttonClass('xs', 'quiet'),
        isStarred && 'bg-accent-soft ring-accent/30 text-accent-fg',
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
      // `flex`: as a block the wrapper is a line box around the button, 1px taller than it.
      className="flex"
    >
      {button}
    </Tooltip>
  )
}
