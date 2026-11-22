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
          'relative flex items-center cursor-pointer select-none hover-bold',
          disabled && 'cursor-not-allowed',
        )}
      >
        <input
          id={label}
          type="checkbox"
          className="border-line-strong bg-surface text-accent-fg focus:ring-focus size-icon rounded-detail hover:bg-surface-sunken"
          checked={checked}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => toggle(e.target.checked)}
          disabled={disabled}
        />
        <span
          className={cn(
            'ml-3 whitespace-nowrap font-medium',
            disabled ? 'text-fg-subtle' : checked ? 'text-accent-fg' : 'text-fg-muted',
          )}
        >
          {label}
        </span>
      </label>
    </div>
  )
}
