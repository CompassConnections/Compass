import {BookmarkIcon as PinOutline} from '@heroicons/react/24/outline'
import {BookmarkIcon as PinSolid} from '@heroicons/react/24/solid'
import toast from 'react-hot-toast'
import {Tooltip} from 'web/components/widgets/tooltip'
import {usePinnedQuestionIds} from 'web/hooks/use-pinned-question-ids'
import {api} from 'web/lib/api'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

interface PinQuestionButtonProps {
  questionId: number
  onPinChange?: (pinnedQuestionIds: number[]) => void
  className?: string
  /** Size the glyph to whatever it sits beside — the default suits a prompt row's controls. */
  iconClassName?: string
}

export function PinQuestionButton({
  questionId,
  onPinChange,
  className,
  iconClassName = 'size-icon',
}: PinQuestionButtonProps) {
  const t = useT()
  const {pinnedQuestionIds, setPinnedQuestionIds, refreshPinnedQuestionIds} = usePinnedQuestionIds()
  const isPinned = (pinnedQuestionIds ?? []).includes(questionId)

  const handlePinToggle = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    api('update-compatibility-question-pin', {
      questionId,
      pinned: !isPinned,
    })
      .then((res) => {
        refreshPinnedQuestionIds()
        setPinnedQuestionIds(res.pinnedQuestionIds ?? [])
        onPinChange?.(res.pinnedQuestionIds ?? [])
      })
      .catch((err) => {
        console.error(err)
        toast.error(err.message ?? t('answers.pinned.error', 'Error updating preference'))
      })
  }

  return (
    <Tooltip
      text={
        isPinned
          ? t('answers.pinned.unpin_tooltip', 'Unpin this prompt')
          : t('answers.pinned.pin_tooltip', 'Pin this prompt to see it first on profiles')
      }
    >
      <button
        className={cn(
          // An SVG is inline, so without this the glyph sits on the button's text baseline with the
          // font's descender space under it — the box is taller than the icon and it lands low
          // against the icons beside it, whatever the row aligns.
          'flex items-center rounded-detail outline-hidden transition-colors focus-visible:ring-2 focus-visible:ring-focus',
          isPinned ? 'text-accent-fg' : 'text-fg-subtle hover:text-fg-muted',
          className,
        )}
        onClick={handlePinToggle}
        aria-label={
          isPinned
            ? t('answers.pinned.unpin_aria', 'Unpin prompt')
            : t('answers.pinned.pin_aria', 'Pin prompt')
        }
      >
        {isPinned ? (
          <PinSolid className={cn('text-accent-fg', iconClassName)} />
        ) : (
          <PinOutline className={cn('text-fg-subtle', iconClassName)} />
        )}
      </button>
    </Tooltip>
  )
}
