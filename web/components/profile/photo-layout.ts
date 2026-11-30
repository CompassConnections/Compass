import {maxBy, minBy, sortBy, sumBy} from 'lodash'

/**
 * The arithmetic behind where a profile's photos go: how many fit whole in the hero, and how the
 * rest pair up into rows under the bio. Pure, so it can be tested without a browser; the components
 * measure and render, this decides.
 *
 * The rule both places follow: no photo is cut off at an edge or hidden behind a sideways scroll, at
 * any width. Each tile keeps its own shape within the limits below, so the crop is at most a trim.
 */

/** A sliver of a photo is worse than a centred crop of it. */
export const MIN_ASPECT = 4 / 5
/** One panorama should not be the whole row. */
export const MAX_ASPECT = 16 / 9
/** The shape assumed while a photo's own is unknown, or when it could not be read. */
export const FALLBACK_ASPECT = MIN_ASPECT
/** Wider than this, a photo is a landscape and gets a row of its own under the bio. */
export const LANDSCAPE_ABOVE = 1.2
/** Space between two photos, in the hero and under the bio (`gap-3`). */
export const PHOTO_GAP_PX = 12
/**
 * Under the bio, two portraits whose shapes differ by less than this count as the same shape when
 * pairing, so near-identical phone photos keep their upload order instead of being shuffled for a
 * difference nobody can see.
 */
const SAME_SHAPE_STEP = 0.05

export function clampAspect(aspect: number | null | undefined) {
  if (!aspect || !Number.isFinite(aspect)) return FALLBACK_ASPECT
  return Math.min(MAX_ASPECT, Math.max(MIN_ASPECT, aspect))
}

/**
 * How many photos the hero shows, and at what height.
 *
 * Photos are taken in upload order as a prefix: the first always shows, then the next while it still
 * fits whole beside the ones before it. It stops at the first that does not fit, rather than skipping
 * ahead to a narrower one further down, so the hero never reorders what the member chose.
 *
 * The first photo's width is capped (`firstMaxWidth`); a shape that would pass the cap lowers the row
 * instead of being cropped further. The others share that height.
 *
 * `rowWidth` is the width the photos may fill given how wide the first one came out. Beside the text
 * that is whatever the text does not take; it is a function because the text gives up width to the
 * first photo (and only to the first), so the room left for the others depends on it.
 */
export function fitHeroPhotos(p: {
  /** Clamped shapes (width / height), in upload order. */
  aspects: number[]
  /** The height the row would like: the text column's beside it, the stacked height above it. */
  height: number
  firstMaxWidth: number
  rowWidth: (firstWidth: number) => number
  gap?: number
}): {height: number; count: number} {
  const {aspects, firstMaxWidth, rowWidth, gap = PHOTO_GAP_PX} = p
  if (aspects.length === 0) return {height: p.height, count: 0}

  const height = Math.max(0, Math.min(p.height, firstMaxWidth / aspects[0]))
  const firstWidth = height * aspects[0]
  // A pixel of slack: a sum that lands a fraction over would wrap or squeeze the text by a hair,
  // which can change its height and start the measuring over.
  const available = rowWidth(firstWidth) - 1

  let used = firstWidth
  let count = 1
  for (const aspect of aspects.slice(1)) {
    const next = used + gap + height * aspect
    if (next > available) break
    used = next
    count++
  }
  return {height, count}
}

export type PhotoRowItem = {
  /** Position in the member's upload order. */
  index: number
  /** Clamped shape, width / height. */
  aspect: number
}

/**
 * Groups the photos under the bio into rows of one or two, each row to be drawn across the full
 * column width with its tiles sharing one height.
 *
 * - Square and portrait photos go two to a row; a landscape gets a row of its own, where it is as
 *   wide as two portraits side by side.
 * - Pairs are formed narrowest with widest, then next-narrowest with next-widest, so the pairs come
 *   out at similar combined widths and therefore similar heights. Photos that are the same shape
 *   (within `SAME_SHAPE_STEP`) pair in upload order.
 * - An odd portrait left over shares a row with the landscape nearest it in upload order, if there
 *   is one. Otherwise it is a row by itself (drawn at half the column, not stretched to all of it).
 * - Within a row, and rows among themselves, the member's upload order decides: each row is placed by
 *   the earliest photo it holds.
 */
export function packPhotoRows<T extends PhotoRowItem>(items: T[]): T[][] {
  const landscapes = items.filter((item) => item.aspect > LANDSCAPE_ABOVE)
  const portraits = items.filter((item) => item.aspect <= LANDSCAPE_ABOVE)

  const shape = (item: T) => Math.round(item.aspect / SAME_SHAPE_STEP)
  const rows: T[][] = []
  let leftover: T | undefined

  // Two pointers over the shapes: the earliest-uploaded of the narrowest with the earliest-uploaded
  // of the widest. Once every remaining photo is one shape, which partner each gets makes no
  // difference to the widths, so they pair in upload order.
  let remaining = sortBy(portraits, 'index')
  while (remaining.length > 1) {
    const narrowest = minBy(remaining, shape)!
    const widest = maxBy(remaining, shape)!
    if (shape(narrowest) === shape(widest)) {
      for (let i = 0; i + 1 < remaining.length; i += 2) rows.push([remaining[i], remaining[i + 1]])
      if (remaining.length % 2) leftover = remaining[remaining.length - 1]
      remaining = []
      break
    }
    // `minBy` and `maxBy` keep the first of a tie, and `remaining` is in upload order.
    rows.push([narrowest, widest])
    remaining = remaining.filter((item) => item !== narrowest && item !== widest)
  }
  if (remaining.length === 1) leftover = remaining[0]

  const soloLandscapes = [...landscapes]
  if (leftover) {
    const partner = minBy(soloLandscapes, (l) => Math.abs(l.index - leftover!.index))
    if (partner) {
      soloLandscapes.splice(soloLandscapes.indexOf(partner), 1)
      rows.push([leftover, partner])
    } else rows.push([leftover])
  }
  for (const landscape of soloLandscapes) rows.push([landscape])

  return sortBy(
    rows.map((row) => sortBy(row, 'index')),
    (row) => row[0].index,
  )
}

/**
 * A row under the bio with a single portrait in it: drawn at half the column, the width it would
 * have had beside a partner, rather than blown up to the full column.
 */
export function isLonePortraitRow(row: PhotoRowItem[]) {
  return row.length === 1 && row[0].aspect <= LANDSCAPE_ABOVE
}

/** The share of a row's width one of its tiles takes (before the cap on its height applies). */
export function rowShare(row: PhotoRowItem[], item: PhotoRowItem) {
  return item.aspect / sumBy(row, 'aspect')
}
