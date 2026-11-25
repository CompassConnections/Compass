import {fieldHelp} from 'web/components/widgets/form-field'
import ShortToggle from 'web/components/widgets/short-toggle'
import {cn} from 'web/lib/util/cn'

/**
 * A yes/no filter: one row of the filter list with its name on the left and a switch on the right.
 *
 * The row is laid out like a `FilterSection` header (same padding, same hover, the name in ink and
 * semibold once the filter is on), so it reads as one more row of the list and not as a different
 * kind of control. It replaces two looks for the same thing: a section that opened onto a single
 * checkbox repeating its own title ("Has photos"), and a pill beside it ("Include incomplete
 * profiles"), the shape choice options use.
 *
 * A `<label>`, so a press anywhere on the row flips the switch and the switch is named by the text.
 */
export function FilterSwitchRow(props: {
  label: string
  /** One quiet line under the name, for a filter whose name needs explaining. */
  help?: string
  on: boolean
  setOn: (on: boolean) => void
  testId?: string
}) {
  const {label, help, on, setOn, testId} = props
  return (
    <label
      className={cn(
        'flex w-full cursor-pointer flex-row items-center justify-between gap-3 rounded-card px-3.5 py-3 transition-colors duration-(--duration-fast)',
        'hover:bg-surface-sunken/60',
        on ? 'text-fg' : 'text-fg-muted hover:text-fg',
      )}
      data-testid={testId}
    >
      <span className="min-w-0">
        <span className={cn('block', on && 'font-semibold')}>{label}</span>
        {help && <span className={cn(fieldHelp, 'block font-normal')}>{help}</span>}
      </span>
      <ShortToggle on={on} setOn={setOn} size="sm" />
    </label>
  )
}
