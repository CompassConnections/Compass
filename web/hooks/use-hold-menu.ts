import {useEffect, useRef, useState} from 'react'
import {useLongPressReveal} from 'web/hooks/use-long-press-reveal'

/**
 * How long a finger has to rest on the element before it sinks under it. A scroll moves or is taken
 * by the browser well within this, so what a scroll starts on stays still; a hold sinks the element
 * on its way to the menu (`LONG_PRESS_MS`, 400ms). The same delay as a card of the people grid.
 */
const TOUCH_PRESS_DELAY_MS = 300

/** A press that drifts further than this is a scroll, not a hold. */
const MOVE_TOLERANCE_PX = 10

/**
 * A press and hold that opens a menu at the finger (`PressMenu`), with the feel of a card of the
 * people grid: the element gives by a hair just before the menu opens, and lets go as it does.
 *
 * `useLongPressReveal` with the two things every such menu needs beside it: where the finger went
 * down, which is where the menu opens, and `sunk`, true from `TOUCH_PRESS_DELAY_MS` into the hold
 * until the menu opens or the finger lifts. Touch only: with a mouse the same actions are behind a
 * "..." shown on hover, and holding the button down does nothing here.
 *
 * Attach `containerRef` to the element that counts as "inside" (a press outside it puts the menu
 * away) and spread `handlers` on what is held, which may be that element or a part of it. Mark the
 * container with `data-press-open` while `open`, so that its siblings can step back.
 *
 * `ProfilePreview` (components/profile-grid.tsx) carries its own copy of this, woven into what a tap
 * on a card does while the profile loads.
 */
export function useHoldMenu<T extends HTMLElement = HTMLElement>() {
  const {containerRef, revealed, setRevealed, start, move, cancel, handlers} =
    useLongPressReveal<T>()
  const [point, setPoint] = useState({x: 0, y: 0})
  const [sunk, setSunk] = useState(false)
  const startRef = useRef<{x: number; y: number} | null>(null)
  const sinkTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  const release = () => {
    if (sinkTimeoutRef.current) {
      clearTimeout(sinkTimeoutRef.current)
      sinkTimeoutRef.current = null
    }
    setSunk(false)
  }
  useEffect(
    () => () => {
      if (sinkTimeoutRef.current) clearTimeout(sinkTimeoutRef.current)
    },
    [],
  )

  const onPointerDown = (e: React.PointerEvent) => {
    // A press on the element while its menu is open puts the menu away, like a press anywhere else
    // (the hook only handles presses outside the container). Holding again reopens it at the new spot.
    if (revealed) setRevealed(false)
    if (e.pointerType !== 'mouse') {
      startRef.current = {x: e.clientX, y: e.clientY}
      setPoint({x: e.clientX, y: e.clientY})
      if (sinkTimeoutRef.current) clearTimeout(sinkTimeoutRef.current)
      sinkTimeoutRef.current = setTimeout(() => {
        sinkTimeoutRef.current = null
        setSunk(true)
      }, TOUCH_PRESS_DELAY_MS)
    }
    start(e)
  }

  // A press that turns into a scroll is neither a hold nor a press.
  const onPointerMove = (e: React.PointerEvent) => {
    move(e)
    const from = startRef.current
    if (
      from &&
      (sunk || sinkTimeoutRef.current) &&
      (Math.abs(e.clientX - from.x) > MOVE_TOLERANCE_PX ||
        Math.abs(e.clientY - from.y) > MOVE_TOLERANCE_PX)
    )
      release()
  }

  const onPointerEnd = () => {
    cancel()
    release()
  }

  return {
    containerRef,
    open: revealed,
    close: () => setRevealed(false),
    /** Where the finger went down, in viewport coordinates: `PressMenu`'s `point`. */
    point,
    /** The finger has rested long enough for the element to give, and the menu is not open yet. */
    sunk: sunk && !revealed,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: onPointerEnd,
      onPointerCancel: onPointerEnd,
      // Browsers still fire a click after the hold, which would follow the link under the finger;
      // the hold would likewise pop the browser's own link menu on top of ours.
      onClick: handlers.onClick,
      onContextMenu: handlers.onContextMenu,
    },
  }
}
