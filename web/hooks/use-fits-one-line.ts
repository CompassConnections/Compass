import {useEffect, useState} from 'react'

import {useSafeLayoutEffect} from './use-safe-layout-effect'

/**
 * Whether the children of a wrapping row fit on one line, for a row that should become another
 * layout (a grid, a column) when they do not, instead of wrapping raggedly.
 *
 * A breakpoint cannot answer this: the row's width depends on its labels, so on the language and on
 * what is selected. German needs half as much room again as English for the same two controls.
 *
 * The caller lays the children out as a `flex-wrap` row while this returns true and as the fallback
 * while it returns false. Whenever the room or the content changes, the row layout is tried again
 * and its children's tops are compared; both renders happen in layout effects, so the layout that
 * does not fit is never painted.
 *
 * `contentKey` is whatever text decides the children's widths, joined into one string.
 */
export function useFitsOneLine(el: HTMLElement | null, contentKey: string) {
  const [fits, setFits] = useState(true)
  const [resizes, setResizes] = useState(0)

  // 1. Something that decides the answer changed: go back to the row.
  useSafeLayoutEffect(() => {
    setFits(true)
  }, [el, resizes, contentKey])

  // 2. In the row, see whether it broke. No dependency list: it has to run on the render that
  // step 1 causes, and it reads the DOM only while the row layout is the one rendered.
  useSafeLayoutEffect(() => {
    if (!fits || !el) return
    const tops = Array.from(el.children, (child) => (child as HTMLElement).offsetTop)
    // Children of one line may differ by a pixel or two when centred at different heights.
    if (tops.some((top) => Math.abs(top - tops[0]) > 8)) setFits(false)
  })

  // The row itself changes size when a font loads, its parent when the window does. Trying again
  // ends on the size it started from, so the observer does not call itself.
  useEffect(() => {
    if (!el) return
    const observer = new ResizeObserver(() => setResizes((n) => n + 1))
    observer.observe(el)
    if (el.parentElement) observer.observe(el.parentElement)
    return () => observer.disconnect()
  }, [el])

  return fits
}
