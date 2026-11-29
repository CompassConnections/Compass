import {cn} from 'web/lib/util/cn'

/**
 * One of the two answers to "who can find me", as a large radio card: its title is the answer and
 * the sentence under it says exactly what follows from it. Used by the space onboarding and by the
 * settings block, so the choice reads the same wherever it is made.
 */
export function AudienceChoice(props: {
  selected: boolean
  onSelect: () => void
  title: string
  text: string
  disabled?: boolean
}) {
  const {selected, onSelect, title, text, disabled} = props
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={disabled}
      onClick={onSelect}
      className={cn(
        'bg-surface w-full rounded-field border p-4 text-left',
        'transition-[color,background-color,border-color,box-shadow] duration-(--duration-fast)',
        'focus-visible:ring-focus focus:outline-hidden focus-visible:ring-2',
        // Selected is the ink colour: a strong edge, drawn as one solid line.
        selected
          ? 'border-line-strong ring-line-strong ring-1'
          : 'border-line-control hover:border-fg-subtle',
        disabled && 'cursor-not-allowed opacity-50',
      )}
    >
      <span className="text-fg block text-body font-medium">{title}</span>
      <span className="text-fg-muted mt-1 block text-small">{text}</span>
    </button>
  )
}
