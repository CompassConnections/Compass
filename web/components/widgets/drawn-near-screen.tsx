import {ReactNode, startTransition, useEffect, useLayoutEffect, useRef, useState} from 'react'
import {flushSync} from 'react-dom'
import {cn} from 'web/lib/util/cn'

/**
 * The size each item was last drawn at, by `heightKey`. Kept for as long as the app is open, so a
 * list that is opened again is as tall as it was left, before any of its items are drawn.
 */
const sizes = new Map<string, {height: number; width: number}>()

/** For the tests. */
export function forgetDrawnSizes() {
  sizes.clear()
}

/**
 * One observer for every frame on the page, not one each: a list left after three pages has some
 * seventy of them, all set up in the same drawing.
 */
const whenNear = new Map<Element, (now?: boolean) => void>()
let nearObserver: IntersectionObserver | undefined
function observeNear(el: Element, onNear: (now?: boolean) => void) {
  nearObserver ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        const callback = whenNear.get(entry.target)
        whenNear.delete(entry.target)
        nearObserver?.unobserve(entry.target)
        callback?.()
      }
    },
    // One screen above and below: drawn before it is scrolled into view.
    {rootMargin: '100% 0px'},
  )
  whenNear.set(el, onNear)
  nearObserver.observe(el)
  return () => {
    whenNear.delete(el)
    nearObserver?.unobserve(el)
  }
}

/**
 * Draws the items on screen now, without waiting for the observer. For a page change animated by the
 * browser: it takes its picture of the new page before the observer has run, and the list was empty
 * frames in it.
 */
export function drawOnScreenNow() {
  const onScreen = [...whenNear].filter(([el]) => {
    const {top, bottom} = el.getBoundingClientRect()
    return bottom > 0 && top < window.innerHeight
  })
  flushSync(() => {
    for (const [el, callback] of onScreen) {
      whenNear.delete(el)
      nearObserver?.unobserve(el)
      callback(true)
    }
  })
}

/** Layout effect in the browser, so a frame of the wrong width is replaced before it is painted. */
const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

/**
 * One item of a long list that is opened again: drawn only once it is near the screen. Until then
 * it is an empty frame of exactly the size the item had when it was last on the page.
 *
 * Why: a page change draws the whole new page before showing any of it. The people directory keeps
 * every card loaded so far, and coming back to it drew them all, 72 after three pages: 2.5 seconds
 * on a phone with nothing moving on screen (measured 2026-12-23). Now it draws the cards on screen
 * and the frames of the others.
 *
 * An item never drawn before has no known size, and is drawn at once, as it always was. A frame of
 * a guessed height was tried first: drawing the item then changed the height of something above the
 * reader and the list moved under their finger (41px in the first check), which only some browsers
 * correct. A frame of the exact size changes nothing when it is filled in. The same if the list is
 * not as wide as it was (a turned phone, a resized window): the size no longer holds, so the item
 * is drawn.
 *
 * An item is first drawn at the size it had, for one frame, and let go after. A profile card is
 * drawn with a guess of its headline's lines and corrected right after: that passing height, on the
 * cards above the reader, is what the scroll position was put back against, and the list landed
 * 140px off (20px a card). Held at its known size, a card that settles changes nothing around it.
 *
 * Once drawn, an item stays: it is not taken out again when it leaves the screen, and nothing it
 * holds (a press, an open menu) is lost by scrolling past it.
 *
 * The frames are as tall as the items were, so the page is as long as it was left and the scroll
 * position can be put back at once (`useScrollRestoration`).
 */
export function DrawnNearScreen(props: {
  /** Names the item and the layout it is drawn in: its size is remembered under this. */
  heightKey: string
  /** Drawn from the start: the items a reader sees when the list opens at its top. */
  eager?: boolean
  /** On the wrapper, drawn or not. */
  className?: string
  /** On the wrapper while it is an empty frame. */
  frameClassName?: string
  children: ReactNode
}) {
  const {heightKey, eager, className, frameClassName, children} = props
  const ref = useRef<HTMLDivElement>(null)
  // 'frame': empty, at the known size. 'settling': drawn, still at the known size. 'drawn': free.
  // Without an IntersectionObserver (an old WebView, the server) everything is drawn, as before.
  const [phase, setPhase] = useState<'frame' | 'settling' | 'drawn'>(() =>
    !sizes.has(heightKey)
      ? 'drawn'
      : eager || typeof IntersectionObserver === 'undefined'
        ? 'settling'
        : 'frame',
  )

  useIsomorphicLayoutEffect(() => {
    if (phase === 'drawn') return
    const el = ref.current
    // Not as wide as when it was measured: the text wraps differently, the height is another one.
    if (!el || el.offsetWidth !== sizes.get(heightKey)?.width) {
      setPhase('drawn')
      return
    }
    if (phase === 'frame') {
      // A transition: drawn in slices between frames, so a scroll or a tap is not held up by it.
      return observeNear(el, (now) =>
        now ? setPhase('settling') : startTransition(() => setPhase('settling')),
      )
    }
    const frame = requestAnimationFrame(() => setPhase('drawn'))
    return () => cancelAnimationFrame(frame)
  }, [phase, heightKey])

  useEffect(() => {
    if (phase !== 'drawn') return
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver((entries) => {
      // The exact height where the browser gives it: a card is 300.28px tall, and twenty frames
      // rounded to 300 put the list 6px off. `offsetHeight` is a whole number.
      const height = entries[entries.length - 1]?.borderBoxSize?.[0]?.blockSize ?? el.offsetHeight
      // Zero is a hidden page (a tab in the background, `display: none`), not a size to keep.
      if (!height) return
      sizes.set(heightKey, {height, width: el.offsetWidth})
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [phase, heightKey])

  const style = phase === 'drawn' ? undefined : {height: sizes.get(heightKey)?.height}
  if (phase === 'frame') {
    return <div ref={ref} aria-hidden className={cn(className, frameClassName)} style={style} />
  }
  return (
    <div ref={ref} className={className} style={style}>
      {children}
    </div>
  )
}
