/** On `<html>` while a finger rests on something a press and hold acts on (see `globals.css`). */
export const HOLDING_PRESS_CLASS = 'holding-press'

/** Whatever ends a touch. The touch events are a second net under the pointer ones. */
const LIFT_EVENTS = ['pointerup', 'pointercancel', 'touchend', 'touchcancel'] as const

/**
 * Makes the whole page unselectable from now until the finger lifts.
 *
 * What a hold acts on is already unselectable (`select-none` on a chat bubble, a card, an inbox
 * row), and on Android that is enough. On iOS it is not: a hold that lands on unselectable content
 * selects the nearest selectable text instead (a timestamp, a heading, another paragraph), under
 * the menu the hold opens. With nothing selectable left on the page the hold finds nothing to
 * select. iOS decides what to select when its own hold fires, about half a second in, so a class
 * set as the finger goes down is in place by then.
 *
 * Called by `useLongPressReveal` when a hold starts, and only then: a hold on anything else selects
 * text as it always did. The class goes when the finger lifts or the browser takes the touch for a
 * scroll, whichever comes first, so it never outlives the press.
 */
export function lockSelectionUntilLift() {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.classList.add(HOLDING_PRESS_CLASS)
  const unlock = () => {
    root.classList.remove(HOLDING_PRESS_CLASS)
    for (const type of LIFT_EVENTS) window.removeEventListener(type, unlock, true)
  }
  // On the window and in the capture phase: the held element may stop the event or be gone by then.
  for (const type of LIFT_EVENTS) window.addEventListener(type, unlock, true)
}
