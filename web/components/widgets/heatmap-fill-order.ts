import {sortBy} from 'lodash'

/**
 * The order and timing in which the world map's countries take their colour.
 *
 * **By size, not by geography.** The order encodes the same thing the fill does: the biggest countries
 * land first, one readable beat each, and the chips under the map appear on the same clock, so list and
 * map read as one object. A ripple outward from the largest country would look smoother, but its order
 * would say nothing about the data and would imply Compass spread out from that country.
 *
 * **Ties are broken by distance from the largest country.** Most countries are tied at one or two
 * members, so ranking alone leaves the tail in arbitrary order and it pops in scattered across the map.
 * Ordering each tie group by distance makes equal-count countries fill as a short sweep instead.
 *
 * Kept free of the atlas geometry so it can be unit-tested without loading the map.
 */

/** How many countries at the head of the ranking get a beat of their own. */
export const HEAD_BEATS = 10
/** Gap between those head beats. */
export const HEAD_STEP_MS = 120
/** Time the whole remaining tail is squeezed into, however long it is. */
export const TAIL_MS = 600
/** How long a single country takes to reach its colour once its turn comes. */
export const FILL_MS = 520

/**
 * When the item at `index` (of `total`, ranked) starts, in ms.
 *
 * The head is evenly spaced. The tail starts one beat after the head and decelerates-in-reverse: its
 * gaps shrink towards the end (quadratic ease-out over the tail's position), so the sequence finishes in
 * the same time whether there are twelve countries or ninety.
 */
export function staggerDelay(index: number, total: number): number {
  if (index < HEAD_BEATS) return index * HEAD_STEP_MS
  const tailCount = total - HEAD_BEATS
  const headEnd = HEAD_BEATS * HEAD_STEP_MS
  if (tailCount <= 1) return headEnd
  const p = (index - HEAD_BEATS) / (tailCount - 1)
  return Math.round(headEnd + TAIL_MS * (1 - (1 - p) * (1 - p)))
}

/** Time from the first country starting to the last one finishing, for `total` ranked items. */
export function sequenceMs(total: number): number {
  if (total <= 0) return 0
  return staggerDelay(total - 1, total) + FILL_MS
}

export type FillItem = {name: string; count: number; centroid: [number, number]}

/** Start delay (ms) per country name, for every item with at least one member. */
export function fillDelays(items: FillItem[]): Map<string, number> {
  const populated = items.filter((i) => i.count > 0)
  if (!populated.length) return new Map()

  // The anchor for tie-breaking: the largest country (first by name among equals, so it is stable).
  const [largest] = sortBy(populated, [(i) => -i.count, (i) => i.name])
  const distance = (i: FillItem) =>
    Math.hypot(i.centroid[0] - largest.centroid[0], i.centroid[1] - largest.centroid[1])

  const ordered = sortBy(populated, [(i) => -i.count, distance, (i) => i.name])
  return new Map(ordered.map((item, index) => [item.name, staggerDelay(index, ordered.length)]))
}
