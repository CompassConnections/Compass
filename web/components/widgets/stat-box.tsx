import {ReactNode} from 'react'
import {cn} from 'web/lib/util/cn'

import {Card} from './card'

export type StatBoxProps = {
  // The main numeric/stat value to display large and centered
  value: string | number
  // The short label/caption shown below the value
  label?: ReactNode
  // Optional additional content (e.g., sublabel) shown below the label
  children?: ReactNode
  // Additional classes for the outer Card wrapper
  className?: string
  // Control the size of the number (default: xl)
  size?: 'lg' | 'xl' | '2xl' | '3xl'
}

/**
 * A box component that displays a large number in the center with a few words below it.
 * It composes the shared Card style for visual consistency.
 */
export function StatBox(props: StatBoxProps) {
  const {value, label, children, className, size = '2xl'} = props

  const sizeClass =
    size === '3xl'
      ? 'text-display'
      : size === '2xl'
        ? 'text-display'
        : size === 'xl'
          ? 'text-headline'
          : 'text-headline'

  return (
    <Card
      className={cn(
        'flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center',
        className,
      )}
    >
      <div className={cn('font-semibold leading-none tracking-tight text-accent-fg', sizeClass)}>
        {value}
      </div>
      {label && <div className="text-fg-muted text-small">{label}</div>}
      {children}
    </Card>
  )
}

export default StatBox
