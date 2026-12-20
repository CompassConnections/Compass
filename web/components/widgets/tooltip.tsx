import {
  arrow,
  autoUpdate,
  flip,
  offset,
  Placement,
  safePolygon,
  shift,
  useClick,
  useDismiss,
  useFloating,
  useHover,
  useInteractions,
  useRole,
} from '@floating-ui/react'
import {Transition} from '@headlessui/react'
import {ReactNode, useRef, useState} from 'react'

// See https://floating-ui.com/docs/react-dom

export function Tooltip(props: {
  text: string | false | undefined | null | ReactNode
  children: ReactNode
  className?: string
  placement?: Placement
  noTap?: boolean
  /**
   * A press on the thing closes the label, and it stays closed until the pointer has left and come
   * back. For a button that is pressed and then typed after (a format button of the chat composer):
   * the label stayed over the first words for as long as the pointer rested on the button.
   */
  closeOnPress?: boolean
  noFade?: boolean
  hasSafePolygon?: boolean
  suppressHydrationWarning?: boolean
  testId?: string
}) {
  const {
    text,
    children,
    className,
    noTap,
    closeOnPress,
    noFade,
    hasSafePolygon,
    suppressHydrationWarning,
    testId,
  } = props

  const arrowRef = useRef(null)
  const [open, setOpen] = useState(false)

  const {x, y, refs, strategy, context} = useFloating({
    open,
    onOpenChange: setOpen,
    whileElementsMounted: autoUpdate,
    placement: props.placement ?? 'top',
    middleware: [offset(8), flip(), shift({padding: 4}), arrow({element: arrowRef})],
  })

  const {getReferenceProps, getFloatingProps} = useInteractions([
    // Hover is a mouse-only concept; touch devices open via useClick below.
    useHover(context, {
      mouseOnly: true,
      handleClose: hasSafePolygon ? safePolygon({buffer: -0.5}) : null,
    }),
    // Tap/click toggles the tooltip (persists on touch) unless tapping is disabled.
    useClick(context, {enabled: !noTap}),
    // Tapping/clicking outside dismisses it, including on touch devices.
    useDismiss(context),
    useRole(context, {role: 'tooltip'}),
  ])

  return text ? (
    <>
      <span
        data-testid={testId}
        suppressHydrationWarning={suppressHydrationWarning}
        className={className}
        ref={refs.setReference as any}
        {...getReferenceProps(closeOnPress ? {onPointerDown: () => setOpen(false)} : undefined)}
      >
        {children}
      </span>
      {/* conditionally render tooltip and fade in/out */}
      <Transition
        show={open}
        enter="transition ease-out duration-(--duration-instant)"
        enterFrom="opacity-0"
        enterTo="opacity-100"
        leave={noFade ? '' : 'transition ease-in duration-(--duration-fast)'}
        leaveFrom="opacity-100"
        leaveTo="opacity-0"
        // div attributes
        as="div"
        ref={refs.setFloating as any}
        style={{position: strategy, top: y ?? 0, left: x ?? 0}}
        // Inverse of the page, in both themes: a tooltip is a label, and the strongest contrast available
        // keeps it from being read as part of the surface it floats over.
        // `rounded-field`, not the pill: a tooltip can run to several lines, and a pill's ends cut the
        // corners off the first and last line.
        className="bg-surface-inverse text-fg-inverse z-20 w-max max-w-xs whitespace-normal rounded-field px-3 py-2 text-center text-small font-medium shadow-overlay ring-1 ring-line"
        suppressHydrationWarning={suppressHydrationWarning}
        {...getFloatingProps()}
      >
        <div role="tooltip">{text}</div>
      </Transition>
    </>
  ) : (
    <>{children}</>
  )
}
