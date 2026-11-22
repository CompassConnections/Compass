import {cn} from 'web/lib/util/cn'

import {Col} from '../layout/col'

export const IncrementButton = (props: {
  amount: number
  onIncrement: () => void
  className?: string
}) => {
  const {amount, onIncrement, className} = props
  return (
    <button
      className={cn(
        'text-fg-subtle active:bg-surface active:text-fg-muted hover:text-fg-muted flex  w-12 flex-row items-center justify-center',
        className,
      )}
      onClick={onIncrement}
    >
      <div className="pointer-events-none text-caption">+{amount}</div>
    </button>
  )
}

export const IncrementDecrementButton = (props: {
  onIncrement: () => void
  onDecrement: () => void
  className?: string
}) => {
  const {onIncrement, onDecrement, className} = props

  return (
    <Col className={className}>
      <button
        className={cn(
          'text-fg-subtle active:bg-surface active:text-fg-muted hover:text-fg-muted flex h-6 w-12 flex-row items-center justify-center',
        )}
        onClick={onIncrement}
      >
        <div className="pointer-events-none">+</div>
      </button>
      <button
        className={cn(
          'text-fg-subtle active:bg-surface active:text-fg-muted hover:text-fg-muted flex h-5.5 w-12 flex-row items-center justify-center',
        )}
        onClick={onDecrement}
      >
        <div className="pointer-events-none">-</div>
      </button>
    </Col>
  )
}

const buttonClasses =
  'text-fg-subtle flex h-9 w-12 flex-row items-center justify-center active:bg-surface'
export const IncrementDecrementAmountButton = (props: {
  amount: number
  incrementBy: (amount: number) => void
}) => {
  const {amount, incrementBy} = props

  return (
    <Col className="divide-line mt-px divide-y text-caption">
      <button className={cn(buttonClasses, '')} onClick={() => incrementBy(amount)}>
        +{amount}
      </button>
      <button className={cn(buttonClasses, '')} onClick={() => incrementBy(-amount)}>
        -{amount}
      </button>
    </Col>
  )
}
