import {sum} from 'lodash'
import {RefObject, useRef, useState} from 'react'

import {useEvent} from './use-event'
import {useSafeLayoutEffect} from './use-safe-layout-effect'

/**
 * `probe` is `beside` drawn for one commit only, to be measured: the two heights that decide the
 * question only exist in the side-by-side layout (stacked, the rail is as wide as the page and may
 * have split into two columns, so its height there says nothing about its height in the rail).
 */
type Placement = 'beside' | 'stacked' | 'probe'

/**
 * Whether the prose column is tall enough to carry a rail beside it.
 *
 * A two-column page reads as two columns only while both have something in them. What fills the
 * prose column is not known from the profile alone: the bio may be empty or hidden from this reader,
 * prompts and endorsements are only sent to members, and the rail's own length follows how many
 * attributes were filled in. So the decision is made on what was actually drawn, by height: the rail
 * may run past the end of the prose by at most `maxOverhang`, and past that it gives up the column
 * and takes the full width (where the caller stacks it between the prose blocks).
 *
 * Always measured in the side-by-side layout, so the answer does not depend on which layout is
 * showing and cannot flip back and forth: from `stacked`, a change in size draws the side-by-side
 * layout for one commit (`probing`), measures it in a layout effect and settles before the browser
 * paints.
 *
 * `prose` elements must be as tall as their content (not stretched by the grid), and an empty one
 * must have no height. `proseGap` is the space between two of them that both have content.
 */
export function useProseCarriesRail(
  prose: RefObject<HTMLElement | null>[],
  rail: RefObject<HTMLElement | null>,
  opts: {
    // False while side by side is not on the table anyway (too narrow, or not measured yet).
    enabled: boolean
    proseGap: number
    maxOverhang: number
    // Best guess for the first paint, before anything is measured (the server-rendered page).
    initial: boolean
  },
) {
  const {enabled, proseGap, maxOverhang, initial} = opts
  const [placement, setPlacement] = useState<Placement>(initial ? 'beside' : 'stacked')
  const placementRef = useRef(placement)

  const measure = useEvent(() => {
    const railEl = rail.current
    if (!railEl) return
    const heights = prose.map((ref) => ref.current?.offsetHeight ?? 0).filter((h) => h > 0)
    const proseHeight = sum(heights) + proseGap * Math.max(0, heights.length - 1)
    setPlacement(railEl.offsetHeight - proseHeight <= maxOverhang ? 'beside' : 'stacked')
  })

  // Side by side just became possible (first measure, or the block grew wide enough): find out
  // before the paint rather than on the observer's first report, which may land a frame later.
  useSafeLayoutEffect(() => {
    if (enabled) setPlacement((prev) => (prev === 'stacked' ? 'probe' : prev))
  }, [enabled])

  useSafeLayoutEffect(() => {
    placementRef.current = placement
    if (enabled && placement !== 'stacked') measure()
  }, [enabled, placement, measure])

  // Content arrives late (prompts, endorsements, photos) and readers resize windows.
  useSafeLayoutEffect(() => {
    if (!enabled) return
    const observer = new ResizeObserver(() => {
      if (placementRef.current === 'stacked') setPlacement('probe')
      else measure()
    })
    for (const ref of [...prose, rail]) if (ref.current) observer.observe(ref.current)
    return () => observer.disconnect()
    // The refs are stable objects; the array holding them is new on every render, so it is not a
    // dependency.
  }, [enabled, measure])

  return {carries: placement !== 'stacked', probing: placement === 'probe'}
}
