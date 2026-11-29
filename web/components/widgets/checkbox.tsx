import {cn} from 'web/lib/util/cn'

export function Checkbox(props: {
  label: string
  checked: boolean
  toggle: (checked: boolean) => void
  className?: string
  disabled?: boolean
}) {
  const {label, checked, toggle, className, disabled} = props

  return (
    <div className={cn('space-y-5 px-2 py-1 text-small', className)}>
      <label
        className={cn(
          'relative flex items-center cursor-pointer select-none',
          disabled && 'cursor-not-allowed',
        )}
      >
        <input
          id={label}
          type="checkbox"
          // No colour of its own: a ticked box takes the ink colour from `globals.css`, like every
          // other "selected" in the app (docs/ui-guidelines.md). It was gold, and so was its label.
          className="border-line-strong bg-surface focus:ring-focus size-icon rounded-detail hover:bg-surface-sunken"
          checked={checked}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => toggle(e.target.checked)}
          disabled={disabled}
        />
        <span
          className={cn(
            'ml-3 whitespace-nowrap font-medium',
            disabled ? 'text-fg-subtle' : checked ? 'text-fg' : 'text-fg-muted',
          )}
        >
          {label}
        </span>
      </label>
    </div>
  )
}
