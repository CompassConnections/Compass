import {CheckIcon} from '@heroicons/react/24/outline'
import {cn} from 'web/lib/util/cn'

/** One of the recipient's topics in the message window: a press puts it in the message, or takes it out. */
export function TopicChip({
  topic,
  selected,
  onToggle,
}: {
  topic: string
  selected: boolean
  onToggle: () => void
}) {
  return (
    <button
      type={'button'}
      onClick={onToggle}
      // Same chip language as the filter rail, so selecting a topic here reads the
      // same as narrowing a search there.
      className={cn(
        'inline-flex items-center gap-1.5 text-small font-medium px-4 py-2 rounded-full border transition-colors duration-(--duration-fast) whitespace-nowrap',
        selected
          ? 'bg-primary border-primary text-fg-on-primary'
          : 'bg-surface border-line text-fg-muted hover:bg-accent-soft hover:border-accent',
      )}
    >
      {/* The check has a place of its own, there whether or not it is shown, as the spinner of
          `Button` has: put straight before the topic, it crashed the page when the browser had
          translated it (COMPASS-3W). `contents` gives the span no box, so it adds no gap. */}
      <span className="contents">
        {selected && <CheckIcon className={'size-icon-xs'} strokeWidth={3} />}
      </span>
      {topic}
    </button>
  )
}
