import {Switch} from '@headlessui/react'
import {cn} from 'web/lib/util/cn'

export type ToggleColorMode = 'primary' | 'warning'

export default function ShortToggle(props: {
  on: boolean
  setOn: (enabled: boolean) => void
  disabled?: boolean
  className?: string
  colorMode?: ToggleColorMode
  size?: 'sm'
  testId?: string
}) {
  const {on, size, setOn, disabled, className, colorMode = 'primary', testId} = props

  const toggleBaseClasses =
    // `ring-offset-surface` here, for every state: it was only on the two "on" branches below, so a
    // focused switch that was off drew its gap in Tailwind's default white, a pale band inside the
    // ring in the dark theme.
    'group relative inline-flex shrink-0 rounded-full border-2 border-transparent ring-offset-2 ring-offset-surface transition-colors duration-(--duration-fast) ease-in-out focus:outline-hidden focus-visible:ring-2 ring-focus'
  const toggleColorClasses = cn({
    // Ink when on, like a selected pill: "selected" is one colour across the app
    // (docs/ui-guidelines.md §3). It was gold, beside navy pills on the same settings page.
    'ring-focus ring-offset-surface bg-primary': on && colorMode === 'primary',
    'ring-warning ring-offset-surface bg-warning': on && colorMode === 'warning',
    // The off track is the control-outline colour at a quarter strength: visible on both the page and
    // a card without competing with the switches that are on.
    'bg-line-strong/25': !on,
  })
  const toggleEnabledClasses = !disabled
    ? 'cursor-pointer hover:opacity-80'
    : 'cursor-not-allowed opacity-30'

  const knobBaseClasses =
    'bg-surface pointer-events-none inline-block rounded-full ring-0 transition duration-(--duration-fast) ease-in-out'
  const knobColorClasses = cn({
    'translate-x-0': !on,
    'translate-x-5': on && size !== 'sm',
    'translate-x-4': on && size === 'sm',
  })

  return (
    <Switch
      data-testid={testId}
      disabled={disabled}
      checked={on}
      onChange={setOn}
      className={cn(
        toggleBaseClasses,
        toggleColorClasses,
        toggleEnabledClasses,
        size === 'sm' ? 'h-5 w-9' : 'h-6 w-11',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          knobBaseClasses,
          knobColorClasses,
          size === 'sm' ? 'size-icon-sm' : 'size-icon',
        )}
      />
    </Switch>
  )
}
