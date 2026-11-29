import {MIN_FIRST_MESSAGE_CHARS} from 'common/moderation/first-message'
import {cn} from 'web/lib/util/cn'

/**
 * Progress of a first message toward the minimum length, with the count beside it.
 *
 * The part that draws, on its own: the composer shows it under the editor, and the home page's
 * example shows the same bar under the message being typed there, against the same constant, so the
 * page cannot promise a rule the product does not enforce.
 */
export function MessageLengthMeter(props: {charCount: number; className?: string}) {
  const {charCount, className} = props
  const pct = Math.min((charCount / MIN_FIRST_MESSAGE_CHARS) * 100, 100)
  const longEnough = charCount >= MIN_FIRST_MESSAGE_CHARS
  // Amber while short, green once it unlocks — the design's signal that the threshold is met. The
  // green is the brand sage rather than the design's raw oklch, so it stays on-palette.
  const barColor = longEnough ? 'var(--color-success)' : 'var(--color-accent)'
  return (
    <div className={cn('w-full flex items-center gap-3.5', className)}>
      <div className={'h-1 flex-1 rounded-full bg-surface-sunken overflow-hidden'}>
        <div
          className={'h-full rounded-full transition-all duration-(--duration-fast) ease-out'}
          style={{background: barColor, width: `${pct}%`}}
        />
      </div>
      <span className={'tabular-nums text-fg-subtle text-small whitespace-nowrap'}>
        {charCount} / {MIN_FIRST_MESSAGE_CHARS}
      </span>
    </div>
  )
}
