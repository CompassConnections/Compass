import {type RefObject, useEffect} from 'react'

/** The fade's full width. The `3rem` fallback in `scrollEndFade` is the same 48px: change both. */
const FADE_PX = 48

/**
 * Keeps `--scroll-fade` on a sideways-scrolling element equal to how far it can still scroll, capped
 * at the fade's width. A mask built from it (see `scrollEndFade`) fades the trailing edge while there
 * is more to see, and thins out over the last stretch instead of switching off at the end. Set on
 * the element directly, not through state: it changes on every scroll event.
 */
export function useScrollEndFade(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      const remaining = Math.max(0, el.scrollWidth - el.clientWidth - el.scrollLeft)
      el.style.setProperty('--scroll-fade', `${Math.min(remaining, FADE_PX)}px`)
    }
    measure()
    el.addEventListener('scroll', measure, {passive: true})
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => {
      el.removeEventListener('scroll', measure)
      observer.disconnect()
    }
  }, [ref])
}

/**
 * The mask for `useScrollEndFade`. Before the hook has measured (the server render, the first
 * paint) it assumes the full fade, since a row that scrolls starts at its beginning.
 */
export const scrollEndFade =
  '[mask-image:linear-gradient(to_right,black_calc(100%-var(--scroll-fade,3rem)),transparent)]'
