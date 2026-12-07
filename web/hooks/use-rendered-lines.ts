import {RefObject, useEffect, useLayoutEffect, useState} from 'react'

/** Layout effect on the client, so the count is corrected before the first paint. */
const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

/**
 * How many lines an element's text takes as it is drawn, for layouts that give what is left to
 * something else (the directory card: the headline in full, then the bio in the lines that remain).
 *
 * `estimate` is returned until the element is measured, and when it cannot be (on the server, or
 * where the line height is not a length). An estimate that is right costs no second render. The
 * element is measured again when it changes size, and when `key` changes, which is for an element
 * that is not always there.
 */
export function useRenderedLines(
  ref: RefObject<HTMLElement | null>,
  estimate: number,
  key?: unknown,
) {
  const [lines, setLines] = useState(estimate)

  useIsomorphicLayoutEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') {
      setLines(estimate)
      return
    }

    const measure = () => {
      // `offsetHeight`, not the bounding box: a transform on an ancestor (the card's press) scales
      // the box and would change the count.
      const lineHeight = parseFloat(getComputedStyle(el).lineHeight)
      const height = el.offsetHeight
      if (lineHeight > 0 && height > 0) setLines(Math.round(height / lineHeight))
    }

    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref, estimate, key])

  return lines
}
