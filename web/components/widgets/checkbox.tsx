import clsx from 'clsx'

export function Checkbox(props: {
  label: string
  checked: boolean
  toggle: (checked: boolean) => void
  className?: string
  disabled?: boolean
}) {
  const {label, checked, toggle, className, disabled} = props

  return (
    <div className={clsx(className, 'space-y-5 px-2 py-1 text-sm')}>
      <label
        className={clsx(
          'relative flex items-center cursor-pointer select-none hover-bold',
          disabled && 'cursor-not-allowed',
        )}
      >
        <input
          id={label}
          type="checkbox"
          className="border-ink-300 bg-canvas-50 dark:border-ink-500 text-primary-700 focus:ring-primary-500 h-5 w-5 rounded-sm hover:bg-canvas-300"
          checked={checked}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => toggle(e.target.checked)}
          disabled={disabled}
        />
        <span
          className={clsx(
            'ml-3 whitespace-nowrap font-medium',
            disabled ? 'text-ink-300' : checked ? 'text-primary-700' : 'text-ink-600',
          )}
        >
          {label}
        </span>
      </label>
    </div>
  )
}
