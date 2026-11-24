import {EyeIcon, EyeSlashIcon} from '@heroicons/react/24/outline'
import {useMemo, useState} from 'react'
import {buttonClass, compactIconButton} from 'web/components/buttons/button'
import {Tooltip} from 'web/components/widgets/tooltip'
import {useHiddenProfiles} from 'web/hooks/use-hidden-profiles'
import {api} from 'web/lib/api'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

export type HideProfileButtonProps = {
  hiddenUserId: string
  onHidden?: (userId: string) => void
  className?: string
  iconClassName?: string
  tooltip?: string
  ariaLabel?: string
  stopPropagation?: boolean
  eyeOff?: boolean
  onPointerDown?: () => void
}

export function HideProfileButton(props: HideProfileButtonProps) {
  const {
    hiddenUserId,
    onHidden,
    className,
    iconClassName,
    tooltip,
    ariaLabel,
    stopPropagation,
    eyeOff,
    onPointerDown,
  } = props

  const t = useT()
  const [submitting, setSubmitting] = useState(false)
  const {hiddenProfiles, refreshHiddenProfiles} = useHiddenProfiles()
  const [optimisticHidden, setOptimisticHidden] = useState<boolean | undefined>(undefined)
  const hidden = useMemo(() => {
    if (optimisticHidden !== undefined) return optimisticHidden
    return hiddenProfiles?.some((u) => u.id === hiddenUserId) ?? false
  }, [hiddenProfiles, hiddenUserId, optimisticHidden])

  const onClick = async (e: React.MouseEvent) => {
    e.preventDefault()
    if (stopPropagation) e.stopPropagation()
    if (submitting) return
    setSubmitting(true)

    // Optimistically update hidden state
    setOptimisticHidden(!hidden)

    try {
      if (hidden) {
        await api('unhide-profile', {hiddenUserId})
      } else {
        await api('hide-profile', {hiddenUserId})
      }
      refreshHiddenProfiles()
      onHidden?.(hiddenUserId)
    } catch (e) {
      console.error('Failed to toggle hide profile', e)
      // Revert optimistic update on failure
      setOptimisticHidden(hidden)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Tooltip
      text={
        hidden
          ? t('profile_grid.unhide_profile', 'Show again in search results')
          : (tooltip ?? t('profile_grid.hide_profile', "Don't show again in search results"))
      }
      noTap
    >
      <button
        data-testid="hide-profile-button"
        className={cn(
          // The `quiet` button itself, as the save and message buttons it sits with, so the three
          // share one ring, colour, hover and transition. It was written out by hand, with a border
          // where they have a ring and no transition, so its hover snapped while theirs faded.
          'relative',
          buttonClass('xs', 'quiet'),
          compactIconButton,
          className,
        )}
        disabled={submitting}
        onClick={onClick}
        onPointerDown={onPointerDown}
        aria-label={
          ariaLabel ??
          (hidden
            ? t('profile_grid.unhide_profile', 'Unhide this profile')
            : t('profile_grid.hide_profile', 'Hide this profile'))
        }
      >
        {/* No colour of their own: the icons take the button's, at rest and on hover. */}
        {hidden || eyeOff ? (
          <EyeSlashIcon className={cn('size-icon-sm', iconClassName)} />
        ) : (
          <EyeIcon className={cn('size-icon-sm', iconClassName)} />
        )}
      </button>
    </Tooltip>
  )
}

export default HideProfileButton
