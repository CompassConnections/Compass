import {useEffect, useRef, useState} from 'react'
import {useSafeLayoutEffect} from 'web/hooks/use-safe-layout-effect'

/**
 * Drives a one-shot entrance animation: tells a component when its element has scrolled into view.
 *
 * - `static` — the first render, and where reduced-motion visitors stay. Render the finished state.
 * - `armed` — motion is allowed and the element has not been seen yet. Render the "before" state.
 * - `entered` — seen. Render the finished state, with the transition.
 *
 * Same contract as `Reveal`: the "before" state is opted into from a layout effect, so server HTML and
 * any client where this never runs show the finished content rather than a blank. The difference from
 * `Reveal` is that the caller decides what "before" looks like (a bar at zero width, columns at zero
 * height) instead of getting a fade, and that `threshold` waits for a real share of the element to be
 * on screen — a chart that grows before the reader has reached it has grown for nobody.
 */
export type EnterState = 'static' | 'armed' | 'entered'

export function useEnterOnce<T extends Element>(threshold = 0.5) {
  const ref = useRef<T | null>(null)
  const [state, setState] = useState<EnterState>('static')

  useSafeLayoutEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    setState('armed')
  }, [])

  useEffect(() => {
    const el = ref.current
    if (state !== 'armed' || !el) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        observer.disconnect()
        setState('entered')
      },
      {threshold},
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [state, threshold])

  return [ref, state] as const
}
