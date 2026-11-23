import * as RxSlider from '@radix-ui/react-slider'
import {ReactNode, useEffect, useState} from 'react'
import {cn} from 'web/lib/util/cn'

const colors = {
  green: ['bg-success', 'focus:outline-success/30 bg-success'],
  'light-green': [
    'bg-success-soft/50 dark:bg-success/50',
    'focus:outline-success/20 bg-success-soft dark:bg-success-soft',
  ],
  red: ['bg-danger', 'focus:outline-danger/30 bg-danger'],
  indigo: ['bg-accent', 'focus:outline-focus/30 bg-accent'],
  // light: ['primary-200', 'primary-300']
} as const
export type Mark = {value: number; label: string}

export function Slider(props: {
  amount: number
  onChange: (newAmount: number) => void
  min?: number
  max?: number
  step?: number
  marks?: Mark[]
  color?: keyof typeof colors
  className?: string
  disabled?: boolean
  inverted?: boolean
}) {
  const {
    amount,
    onChange,
    min = 0,
    max = 100,
    step,
    marks,
    className,
    disabled,
    color = 'indigo',
    inverted,
  } = props

  const [trackClasses, thumbClasses] = colors[color]

  return (
    <RxSlider.Root
      className={cn(
        'relative flex touch-none select-none items-center',
        marks ? 'h-10.5' : 'h-5',
        className,
      )}
      value={[amount]}
      onValueChange={([val]) => onChange(val)}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      inverted={inverted}
    >
      <Track className={trackClasses}>
        <div className="absolute left-2.5 right-2.5 h-full">
          {marks?.map(({value, label}) => (
            <div
              className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
              style={{left: `${(value / (max - min)) * 100}%`}}
              key={value}
            >
              <div
                className={cn(
                  amount >= value ? trackClasses : 'bg-surface-sunken',
                  'size-2 rounded-full',
                )}
              />
              {/* `fg-muted`: at 12.8px on the page, `fg-subtle` was 4.3:1, just under AA. */}
              <span className="text-fg-muted absolute left-1/2 top-4 -translate-x-1/2 text-caption">
                {label}
              </span>
            </div>
          ))}
        </div>
      </Track>
      <Thumb className={thumbClasses} />
    </RxSlider.Root>
  )
}

export function RangeSlider(props: {
  lowValue: number
  highValue: number
  setValues: (low: number, high: number) => void
  min?: number
  max?: number
  disabled?: boolean
  step?: number
  color?: keyof typeof colors
  handleSize?: number
  className?: string
  marks?: Mark[]
}) {
  const {
    lowValue,
    highValue,
    setValues,
    min,
    max,
    step,
    disabled,
    color = 'indigo',
    className,
    marks,
  } = props

  const [trackClasses, thumbClasses] = colors[color]
  const [dragValues, setDragValues] = useState<[number, number]>([lowValue, highValue])

  // keep local drag state in sync with external values
  useEffect(() => {
    setDragValues([lowValue, highValue])
  }, [lowValue, highValue])

  // debounce parent updates while dragging to avoid excessive re-renders/queries
  useEffect(() => {
    const [low, high] = dragValues
    const t = setTimeout(() => {
      setValues(low, high)
    }, 200)
    return () => clearTimeout(t)
  }, [dragValues])

  return (
    <RxSlider.Root
      className={cn(
        'relative flex h-7 touch-none select-none items-center',
        // mark labels are absolutely positioned below the track, so they'd otherwise spill past
        // the container's own padding and get clipped
        marks && 'mb-5',
        className,
      )}
      value={dragValues}
      step={step ?? 1}
      onValueChange={(vals: number[]) => setDragValues([vals[0], vals[1]])} // update continuously for UI feedback
      min={min}
      max={max}
      disabled={disabled}
    >
      <Track className={trackClasses}>
        <div>
          {marks?.map(({value, label}) => (
            <div
              className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
              style={{left: `${value}%`}}
              key={value}
            >
              <span className="text-fg-subtle absolute left-1/2 top-4 -translate-x-1/2 text-caption">
                {label}
              </span>
            </div>
          ))}
        </div>
      </Track>
      <Thumb className={thumbClasses} />
      <Thumb className={thumbClasses} />
    </RxSlider.Root>
  )
}

const Track = (props: {className: string; children?: ReactNode}) => {
  const {className, children} = props
  return (
    <RxSlider.Track className="bg-surface-sunken relative h-1 grow rounded-full">
      {children}
      <RxSlider.Range className={cn('absolute h-full rounded-full', className)} />
    </RxSlider.Track>
  )
}

const Thumb = (props: {className: string}) => (
  <RxSlider.Thumb
    className={cn(
      'block size-icon cursor-col-resize rounded-full outline-solid outline-4 outline-transparent transition-colors',
      props.className,
    )}
  />
)
