import {Switch} from '@headlessui/react'
import {cn} from 'web/lib/util/cn'

export default function IconToggle(props: {
  on: boolean
  setOn: (on: boolean) => void
  onIcon: React.ComponentType<{className?: string}>
  offIcon: React.ComponentType<{className?: string}>
  className?: string
}) {
  const {on, setOn, className} = props

  return (
    <Switch
      checked={on}
      onChange={setOn}
      className={cn(
        on ? 'bg-accent' : 'bg-surface',
        'relative inline-flex h-6 w-10 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-(--duration-fast) ease-in-out',
        className,
      )}
    >
      <span className="sr-only">Use setting</span>
      <span
        className={cn(
          on ? 'translate-x-4' : 'translate-x-0',
          'bg-surface pointer-events-none relative inline-block size-icon transform rounded-full shadow-sm ring-0 transition duration-(--duration-fast) ease-in-out',
        )}
      >
        <span
          className={cn(
            on
              ? 'opacity-0 duration-(--duration-instant) ease-out'
              : 'opacity-100 duration-(--duration-fast) ease-in',
            'absolute inset-0 flex h-full w-full items-center justify-center transition-opacity',
          )}
          aria-hidden="true"
        >
          {<props.offIcon className={'text-fg-muted h-4'} />}
        </span>
        <span
          className={cn(
            on
              ? 'opacity-100 duration-(--duration-fast) ease-in'
              : 'opacity-0 duration-(--duration-instant) ease-out',
            'absolute inset-0 flex h-full w-full items-center justify-center transition-opacity',
          )}
          aria-hidden="true"
        >
          {<props.onIcon className={'text-accent-fg h-7'} />}
        </span>
      </span>
    </Switch>
  )
}
