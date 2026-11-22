import {ChevronDown} from 'lucide-react'
import {cn} from 'web/lib/util/cn'

export function ReplyToggle(props: {
  seeReplies: boolean
  numComments: number
  onSeeReplyClick?: () => void
}) {
  const {seeReplies, numComments, onSeeReplyClick} = props

  if (numComments === 0) return null

  return (
    <button
      className="text-fg-subtle hover:text-accent-fg flex items-center gap-2 text-small transition-colors"
      onClick={onSeeReplyClick}
    >
      <div className={cn(numComments === 0 ? 'hidden' : 'flex select-none items-center gap-1')}>
        <ChevronDown
          className={cn('size-2 transition-transform', seeReplies ? '' : 'rotate-[-60deg]')}
        />
        {numComments} {numComments === 1 ? 'reply' : 'replies'}
      </div>
    </button>
  )
}
