import * as RxSlider from '@radix-ui/react-slider'
import {PointerEvent, ReactNode, useEffect, useState} from 'react'
import {hapticTick} from 'web/lib/haptics'
import {cn} from 'web/lib/util/cn'

const colors = {
  green: ['bg-success', 'focus:outline-success/30 bg-success'],
  'light-green': [
    'bg-success-soft/50 dark:bg-success/50',
    'focus:outline-success/20 bg-success-soft dark:bg-success-soft',
  ],
  red: ['bg-danger', 'focus:outline-danger/30 bg-danger'],
  // The default. Ink, not gold: gold on the page is 2.2:1, under the 3:1 a control's own shape needs,
  // and "selected" is the ink colour everywhere else. The thumb is a surface disc with an ink edge, so
  // it reads as a handle on the range rather than a blob at its end. Focused from the keyboard, its
  // edge turns to the focus colour and thickens: one solid edge, not a translucent halo that also
  // showed on every click, and not a second ring set off from the first.
  indigo: [
    'bg-primary',
    'bg-surface border-2 border-line-strong focus-visible:border-focus focus-visible:ring-2 focus-visible:ring-focus group-data-pointer/slider:border-line-strong!',
  ],
  // light: ['primary-200', 'primary-300']
} as const
export type Mark = {value: number; label: string}

/**
 * Keeps the thumb's focus ring for the keyboard. Radix focuses a thumb itself when the pointer goes
 * down on it or on the track, and the browser counts that scripted focus as `:focus-visible`, so the
 * ring would otherwise show on every click and drag. Spread on the slider root; the thumb drops its
 * ring while `data-pointer` is set.
 */
function usePointerFocus() {
  const [pointer, setPointer] = useState(false)
  return {
    'data-pointer': pointer ? '' : undefined,
    onPointerDownCapture: () => setPointer(true),
    onKeyDownCapture: () => setPointer(false),
    // Only when focus leaves the slider: moving from one thumb to the other is still the pointer.
    onBlur: (e: React.FocusEvent<HTMLElement>) => {
      if (!e.currentTarget.contains(e.relatedTarget)) setPointer(false)
    },
  }
}

/** How far a finger has to travel sideways before it is dragging the thumb. */
const DRAG_START_PX = 4

/**
 * What a finger on a slider turns out to be doing. A finger that lands on a slider is most often on
 * its way down the page, so nothing it does changes the value until it has moved sideways:
 *
 * - it moves sideways: a drag, and from then on the thumb follows it;
 * - it lifts where it landed, on the track: a tap, and the value it pointed at is applied then;
 * - the browser takes it to scroll the page (`pointercancel`): the value stays as it was.
 *
 * Kept apart from the hook below so the three cases can be tested without a browser.
 */
export function touchDrag() {
  let gesture: {
    x: number
    y: number
    before: number[]
    onTrack: boolean
    dragging: boolean
    held?: number[]
  } | null = null

  return {
    /** A finger went down, on the track or on a thumb, with the slider at `before`. */
    down(at: {clientX: number; clientY: number}, before: number[], onTrack: boolean) {
      gesture = {x: at.clientX, y: at.clientY, before, onTrack, dragging: false}
    },
    move(at: {clientX: number; clientY: number}) {
      if (!gesture || gesture.dragging) return
      const dx = Math.abs(at.clientX - gesture.x)
      const dy = Math.abs(at.clientY - gesture.y)
      if (dx >= DRAG_START_PX && dx > dy) gesture.dragging = true
    },
    /** Whether `next` is kept back, the finger not having shown yet what it is doing. */
    holds(next: number[]) {
      if (!gesture || gesture.dragging) return false
      gesture.held = next
      return true
    },
    /** The finger lifted. Returns the values to apply when that was a tap on the track. */
    up() {
      const ended = gesture
      gesture = null
      return ended && !ended.dragging && ended.onTrack ? ended.held : undefined
    },
    /** The browser took the gesture. Returns the values to put back if the thumb had moved. */
    cancel() {
      const ended = gesture
      gesture = null
      return ended?.dragging ? ended.before : undefined
    },
    /** Not a finger (a mouse): nothing to wait for. */
    clear() {
      gesture = null
    },
  }
}

/**
 * Lets a finger scroll the page across a slider. The root is `touch-pan-y`, so the browser scrolls on
 * a vertical swipe that starts on it; but Radix moves the thumb as soon as a pointer goes down on the
 * track, before anyone can tell a scroll from a drag, and the value it jumped to stayed once the page
 * had scrolled away. This holds the value back until the finger is dragging sideways (see
 * `touchDrag`). Spread on the slider root in place of `onValueChange`. A mouse is not held back.
 */
function useTouchDrag(values: number[], onChange: (values: number[]) => void) {
  const [drag] = useState(touchDrag)
  // A value that moves is felt in the native apps, one tick a step (lib/haptics.ts): the thumb is
  // under the finger, so the finger says what the eye cannot see. Only a value that is applied: not
  // one held back, and not the one put back when the browser takes the gesture.
  const apply = (next: number[]) => {
    hapticTick()
    onChange(next)
  }
  return {
    onValueChange: (next: number[]) => {
      if (!drag.holds(next)) apply(next)
    },
    // Radix runs these before its own handlers, so the gesture is known by the time it reports a value.
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.pointerType === 'mouse') return drag.clear()
      // A thumb is the `role="slider"` element; anything else under the root is the track.
      drag.down(e, values, (e.target as HTMLElement).getAttribute('role') !== 'slider')
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => drag.move(e),
    onPointerUp: () => {
      const tapped = drag.up()
      if (tapped) apply(tapped)
    },
    onPointerCancel: () => {
      const before = drag.cancel()
      if (before) onChange(before)
    },
  }
}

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
  const pointerFocus = usePointerFocus()
  const touch = useTouchDrag([amount], ([val]) => onChange(val))

  return (
    <RxSlider.Root
      {...pointerFocus}
      {...touch}
      className={cn(
        // `touch-pan-y`, not `touch-none`: a swipe down the page that starts here scrolls the page.
        'group/slider relative flex touch-pan-y select-none items-center',
        // `mb-3`: the tick labels hang about 11px below this box, so whatever came next (the Big Five
        // help line) started right under them and read as part of the scale.
        marks ? 'mb-3 h-10.5' : 'h-5',
        className,
      )}
      value={[amount]}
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
  /** Report every step of a drag at once, with no debounce. For a form, where a readout beside the
   *  slider has to follow the thumb and nothing is fetched on change. */
  live?: boolean
  /** Accessible names for the low and high thumbs. */
  thumbLabels?: [string, string]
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
    live,
    thumbLabels,
  } = props

  const [trackClasses, thumbClasses] = colors[color]
  const [dragValues, setDragValues] = useState<[number, number]>([lowValue, highValue])

  // keep local drag state in sync with external values
  useEffect(() => {
    setDragValues([lowValue, highValue])
  }, [lowValue, highValue])

  // debounce parent updates while dragging to avoid excessive re-renders/queries
  useEffect(() => {
    if (live) return
    const [low, high] = dragValues
    const t = setTimeout(() => {
      setValues(low, high)
    }, 200)
    return () => clearTimeout(t)
  }, [dragValues])

  const pointerFocus = usePointerFocus()
  const touch = useTouchDrag(dragValues, (vals) => {
    setDragValues([vals[0], vals[1]]) // update continuously for UI feedback
    if (live) setValues(vals[0], vals[1])
  })

  return (
    <RxSlider.Root
      {...pointerFocus}
      {...touch}
      className={cn(
        // `touch-pan-y`, not `touch-none`: a swipe down the page that starts here scrolls the page.
        'group/slider relative flex h-7 touch-pan-y select-none items-center',
        // mark labels are absolutely positioned below the track, so they'd otherwise spill past
        // the container's own padding and get clipped
        marks && 'mb-5',
        className,
      )}
      value={dragValues}
      step={step ?? 1}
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
              {/* The end labels line up with the ends of the track instead of being centred on
                  them, where "18" started left of the track and "60+" ran into the panel's edge. */}
              <span
                className={cn(
                  'text-fg-muted absolute top-4 text-caption',
                  value <= 0 ? 'left-0' : value >= 100 ? 'right-0' : 'left-1/2 -translate-x-1/2',
                )}
              >
                {label}
              </span>
            </div>
          ))}
        </div>
      </Track>
      <Thumb className={thumbClasses} label={thumbLabels?.[0]} />
      <Thumb className={thumbClasses} label={thumbLabels?.[1]} />
    </RxSlider.Root>
  )
}

const Track = (props: {className: string; children?: ReactNode}) => {
  const {className, children} = props
  // `line`, not `surface-sunken`: a slider can sit straight on the page background (the profile
  // form), where `surface-sunken` is one faint step away and the empty track disappeared.
  return (
    <RxSlider.Track className="bg-line relative h-1 grow rounded-full">
      {children}
      <RxSlider.Range className={cn('absolute h-full rounded-full', className)} />
    </RxSlider.Track>
  )
}

const Thumb = (props: {className: string; label?: string}) => (
  <RxSlider.Thumb
    // Spread only when set: Radix spreads its props after its own default label ("Minimum" /
    // "Maximum" on a range), so an explicit `aria-label={undefined}` left every thumb unnamed.
    {...(props.label ? {'aria-label': props.label} : {})}
    className={cn(
      'block size-icon cursor-grab active:cursor-grabbing rounded-full group-data-pointer/slider:ring-0! group-data-pointer/slider:ring-offset-0! outline-solid outline-4 outline-transparent transition-[color,background-color,border-color,box-shadow]',
      props.className,
    )}
  />
)
