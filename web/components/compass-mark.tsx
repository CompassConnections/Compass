import {SVGProps} from 'react'

/**
 * The Compass mark in its own colours, drawn inline: the navy rose and the red needle and heart, with
 * no ground of its own. Put it on something light.
 *
 * For a mark that has to stay sharp at any size, where an `<img>` of one of the PNG icons would not.
 * It is an `<svg>`, so it also nests in another one: give it `x`, `y`, `width` and `height` there.
 *
 * The two paths are those of `web/public/favicon.svg`, redrawn from geometry on 2026-12-15 (straight
 * edges, one true circle, the left half the mirror of the right). If the logo changes, copy them
 * again from that file.
 *
 * The colours, the two paths and their box are exported for a painter that cannot use the component:
 * the canvas that draws the QR code a member downloads (`new Path2D(MARK_ROSE)`, filled `evenodd`).
 */
export function CompassMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox={`${MARK_BOX.x} ${MARK_BOX.y} ${MARK_BOX.side} ${MARK_BOX.side}`}
      aria-hidden
      {...props}
    >
      <path fill={MARK_NAVY} fillRule="evenodd" d={MARK_ROSE} />
      <path fill={MARK_RED} d={MARK_NEEDLE_AND_HEART} />
    </svg>
  )
}

/** The mark's navy and red, the same in both themes. */
export const MARK_NAVY = '#1d384b'
export const MARK_RED = '#e94734'
/** The cream the mark is drawn on in the app icon (`public/icons/icon-512x512.png`). */
export const MARK_CREAM = '#f8efe0'

/** The square the two paths are drawn in: the mark's own bounds with a hair of margin, so the mark
 *  fills it edge to edge. It is centred on those bounds, which puts the ring's centre 1.5% below the
 *  middle (the north point is longer than the south one). */
export const MARK_BOX = {x: 6, y: -4, side: 692}

/** Side of the mark's box as a fraction of the cream tile it sits on in a QR code. The app icon gives
 *  the rose two thirds of its tile; here the tile is about 40px wide, and at that proportion the rose
 *  was 26px and hard to make out. At 0.8 it is 31px and still has a tenth of the tile clear on each
 *  side. It changes nothing for a scanner: the tile, not the rose, is what covers the code. */
export const MARK_ON_TILE = 0.8

/** The navy rose: the ring and its points. Its holes need the `evenodd` fill rule. */
export const MARK_ROSE =
  'M365.94 119.42A233 233 0 0 1 508.62 179.49L544.12 155.72A3 3 0 0 1 548.28 159.88L524.51 195.38A233 233 0 0 1 583.54 325.98L692.69 349.56A2.5 2.5 0 0 1 692.69 354.44L583.54 378.02A233 233 0 0 1 524.51 508.62L548.28 544.12A3 3 0 0 1 544.12 548.28L508.62 524.51A233 233 0 0 1 374.14 583.95L354.45 676.95A2.5 2.5 0 0 1 349.55 676.95L329.86 583.95A233 233 0 0 1 195.38 524.51L159.88 548.28A3 3 0 0 1 155.72 544.12L179.49 508.62A233 233 0 0 1 120.46 378.02L11.31 354.44A2.5 2.5 0 0 1 11.31 349.56L120.46 325.98A233 233 0 0 1 179.49 195.38L155.72 159.88A3 3 0 0 1 159.88 155.72L195.38 179.49A233 233 0 0 1 338.06 119.42L334.16 142.96A209.8 209.8 0 0 0 144.54 320.78L226.94 302.98A42.97 42.97 0 0 0 241.46 333.16L96.5 352L276.82 375.44L323.53 416.36L352 574.1L380.47 416.36L427.18 375.44L607.5 352L462.54 333.16A42.97 42.97 0 0 0 477.06 302.98L559.46 320.78A209.8 209.8 0 0 0 369.84 142.96ZM559.46 383.22A209.8 209.8 0 0 1 379.21 560.03L404.69 439.73L453.36 468.97A1.2 1.2 0 0 0 455.01 467.32L422.28 412.85ZM144.54 383.22A209.8 209.8 0 0 0 324.79 560.03L299.31 439.73L250.64 468.97A1.2 1.2 0 0 1 248.99 467.32L281.72 412.85Z'

/** The red north needle and the heart. */
export const MARK_NEEDLE_AND_HEART =
  'M349.55 6.19A2.5 2.5 0 0 1 354.45 6.19L394.63 204.53L367.88 223.79L352 100L336.12 223.79L309.37 204.53ZM352 267.52C363.5 249.69 381.67 228.81 408.55 228.81C433.15 228.81 458.13 251.62 458.13 283.37C458.13 310.68 434.24 336.25 414.45 353.59L352 408.3L289.55 353.59C269.76 336.25 245.87 310.68 245.87 283.37C245.87 251.62 270.85 228.81 295.45 228.81C322.33 228.81 340.5 249.69 352 267.52Z'
