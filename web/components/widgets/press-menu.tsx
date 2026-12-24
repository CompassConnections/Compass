import {flip, FloatingPortal, offset, Placement, shift, useFloating} from '@floating-ui/react'
import {useEffect, useRef} from 'react'
import {DropdownItem} from 'web/components/comments/dropdown-menu'
import {overlay} from 'web/components/widgets/surface'
import {cn} from 'web/lib/util/cn'

const MENU_ITEM_CLASS =
  'text-fg flex w-full items-center gap-2 px-3 py-2 text-left text-small rounded-control hover:bg-surface-sunken'

/**
 * The menu a press and hold opens on a touch screen, at the point that was pressed.
 *
 * It looks and moves like the one on a chat message (`MessageBubble`, which still carries its own
 * copy of this markup): the same overlay surface, the same rows, the same `press-menu` animation
 * growing out of the finger. Pair it with `useLongPressReveal`: `open` is the hook's `revealed`,
 * `onClose` puts it away, and `point` is where the pointer went down, in viewport coordinates.
 *
 * Portalled to the body and positioned `fixed`: the things that hold a press (a card, a message)
 * sit inside scroll containers and clipped boxes, either of which would cut the menu off.
 *
 * While it is open, a tap outside it only closes it and does nothing else (see the backdrop below).
 */
export function PressMenu(props: {
  open: boolean
  onClose: () => void
  point: {x: number; y: number}
  items: DropdownItem[]
  placement?: Placement
  className?: string
  testId?: string
}) {
  const {open, onClose, point, items, placement = 'bottom-start', className, testId} = props
  const {
    refs,
    floatingStyles,
    x: menuX,
    y: menuY,
    isPositioned,
  } = useFloating({
    // Just under the finger; above it when there is no room below.
    placement,
    strategy: 'fixed',
    middleware: [offset(12), flip({padding: 8}), shift({padding: 8})],
  })

  // A zero-size box at the press point stands in for a reference element.
  useEffect(() => {
    if (!open) return
    refs.setPositionReference({
      getBoundingClientRect: () => new DOMRect(point.x, point.y, 0, 0),
    })
  }, [open, point.x, point.y, refs])

  // Set by a press that starts on the backdrop: only the click of such a press closes the menu. The
  // hold that opened it ends with the finger over the backdrop, which was not there when it went
  // down, and where the browser sends a click for that release (Chrome does when the hold raised no
  // context menu) it lands on the backdrop and would close the menu the moment the finger lifts.
  const pressedOutsideRef = useRef(false)
  useEffect(() => {
    if (open) pressedOutsideRef.current = false
  }, [open])

  if (!open || items.length === 0) return null

  return (
    <FloatingPortal>
      {/* A tap anywhere outside the menu only puts it away: this invisible sheet over the whole
          screen takes that tap, so it never reaches the card, link or button underneath (it used to
          close the menu and open a profile in the same tap). It closes on the click, not on the
          press, so it is still there when the click lands; a press that turns into a scroll closes
          it too. Stopping the press here also keeps it from `useLongPressReveal`'s document
          listener, which would otherwise close the menu first. */}
      <div
        aria-hidden
        // Unselectable, like the menu below: the finger that opened the menu is still down on it.
        className="fixed inset-0 z-50 select-none [-webkit-touch-callout:none]"
        data-testid={testId ? `${testId}-backdrop` : undefined}
        onPointerDown={(e) => {
          e.stopPropagation()
          pressedOutsideRef.current = true
        }}
        onPointerCancel={onClose}
        onContextMenu={(e) => e.preventDefault()}
        onClick={(e) => {
          e.preventDefault()
          e.stopPropagation()
          // The click of the hold's own release: swallowed like any other, and the menu stays.
          if (!pressedOutsideRef.current) return
          onClose()
        }}
      />
      <div
        ref={refs.setFloating}
        style={floatingStyles}
        // The menu opens under a finger that is still down, outside the unselectable element that
        // was held: on iOS the rest of the hold selected the label it landed on ("Message") and
        // raised Copy / Translate / Share over the menu. A menu's labels are never text to select.
        className="z-50 select-none [-webkit-touch-callout:none]"
        // The portal puts the menu outside the pressed element in the DOM, so the hook's
        // dismiss-on-outside-press would close it before a tap on an item lands. Stopping the event
        // here keeps it from reaching that document listener.
        onPointerDown={(e) => e.stopPropagation()}
        // React events bubble through portals: without this a tap on an item is also a click on
        // whatever holds the menu in the React tree, which for a profile card is a link.
        onClick={(e) => e.stopPropagation()}
      >
        {/* Always mounted while open, so the menu has its size when the position is worked out, but
            invisible until then: the animation class goes on once the origin is right. */}
        <div
          role="menu"
          className={cn(
            overlay,
            'w-44 p-1.5',
            isPositioned ? 'press-menu' : 'invisible',
            className,
          )}
          style={{transformOrigin: `${point.x - menuX}px ${point.y - menuY}px`}}
          data-testid={testId}
        >
          {items.map((item) => (
            <button
              key={item.name}
              type="button"
              role="menuitem"
              className={MENU_ITEM_CLASS}
              onClick={() => {
                onClose()
                void item.onClick()
              }}
            >
              {item.icon}
              {item.name}
            </button>
          ))}
        </div>
      </div>
    </FloatingPortal>
  )
}
