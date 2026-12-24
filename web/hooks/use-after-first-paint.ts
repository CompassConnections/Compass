import {startTransition, useEffect, useState} from 'react'

/**
 * False while a page is first drawn, true just after that drawing is on screen.
 *
 * For a long page: what is under `true` is left out of the first drawing, which is what a page
 * change waits for, and drawn right after it. The second drawing is a transition, done in slices
 * between frames, so the page already on screen scrolls and takes taps meanwhile.
 *
 * The profile form drew its eighteen sections before showing the first: 1.5 seconds on a phone
 * with the previous page still on screen (measured 2026-12-23).
 */
export function useAfterFirstPaint() {
  const [after, setAfter] = useState(false)
  useEffect(() => {
    // One frame, so the first drawing is painted before the second one starts.
    const frame = requestAnimationFrame(() => startTransition(() => setAfter(true)))
    return () => cancelAnimationFrame(frame)
  }, [])
  return after
}
