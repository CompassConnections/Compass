import {
  MARK_BOX,
  MARK_CREAM,
  MARK_NAVY,
  MARK_NEEDLE_AND_HEART,
  MARK_ON_TILE,
  MARK_RED,
  MARK_ROSE,
} from 'web/components/compass-mark'

import {
  EYE_DOT_RADIUS,
  LOGO_CORNER,
  MODULE_COLOR,
  MODULE_RADIUS,
  QrLayout,
  QUIET,
} from './qr-layout'

/**
 * The canvas painter of the QR code: `qrLayout` in, pixels out. It is the second painter of that
 * layout, after the SVG of `web/components/widgets/qr-code.tsx`, and follows it shape for shape:
 * full-size rounded modules, square finder rings, the plate, the cream tile, the mark. Change how
 * something is drawn there and change it here.
 *
 * What it is for, and why a canvas: `qr-download.ts`. It is apart from that file so that it holds
 * nothing but drawing, with no file to save and no app to ask.
 */

/** The side the file aims for, in pixels. */
const TARGET_SIDE = 1800

/** The part of a 2D canvas context the painter uses, so a test can hand it a recorder. */
export type QrPainterContext = Pick<
  CanvasRenderingContext2D,
  | 'setTransform'
  | 'fillRect'
  | 'strokeRect'
  | 'beginPath'
  | 'moveTo'
  | 'arcTo'
  | 'closePath'
  | 'fill'
  | 'save'
  | 'restore'
  | 'translate'
  | 'scale'
  | 'fillStyle'
  | 'strokeStyle'
  | 'lineWidth'
  | 'lineJoin'
>

/** Pixels per module for a layout: the whole number that brings the side closest to the target. */
export const qrCellSize = (layout: QrLayout) => Math.max(1, Math.round(TARGET_SIDE / layout.size))

/**
 * Adds a rounded rectangle to the current path. Written with `arcTo` rather than `roundRect()`, which
 * the WebViews of older phones do not have.
 */
function roundedRect(
  context: QrPainterContext,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  context.moveTo(x + radius, y)
  context.arcTo(x + width, y, x + width, y + height, radius)
  context.arcTo(x + width, y + height, x, y + height, radius)
  context.arcTo(x, y + height, x, y, radius)
  context.arcTo(x, y, x + width, y, radius)
  context.closePath()
}

/**
 * Paints a layout, `cell` pixels to the module. `logo` says whether the layout was made with the
 * middle left free for the mark: the two go together, as the `logo` prop does on the component.
 *
 * Everything is in module units, the same numbers the SVG is written in, under one scale.
 */
export function paintQr(context: QrPainterContext, layout: QrLayout, cell: number, logo = true) {
  const {size, modules, eyes, centre, plate} = layout
  context.setTransform(cell, 0, 0, cell, 0, 0)

  // The quiet zone is painted, as on the page: it is part of the code.
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, size, size)

  // Full-size modules with rounded corners, as one path: neighbours touch and merge.
  context.fillStyle = MODULE_COLOR
  context.beginPath()
  for (const [row, col] of modules) {
    roundedRect(context, QUIET + col, QUIET + row, 1, 1, MODULE_RADIUS)
  }
  context.fill()

  // Finder eyes: a square ring, one module thick, and a softened 3×3 centre. The ring's corners stay
  // square (a mitred stroke), for the reason given on the component.
  context.strokeStyle = MODULE_COLOR
  context.lineWidth = 1
  context.lineJoin = 'miter'
  for (const [row, col] of eyes) {
    context.strokeRect(QUIET + col + 0.5, QUIET + row + 0.5, 6, 6)
    context.beginPath()
    roundedRect(context, QUIET + col + 2, QUIET + row + 2, 3, 3, EYE_DOT_RADIUS)
    context.fill()
  }

  if (!logo) return

  // The light plate, the cream tile of the app icon on it, and the mark on the tile.
  const plateStart = QUIET + centre - plate / 2
  context.fillStyle = '#ffffff'
  context.beginPath()
  roundedRect(context, plateStart, plateStart, plate, plate, plate * LOGO_CORNER)
  context.fill()

  const tile = layout.mark
  const tileStart = QUIET + centre - tile / 2
  context.fillStyle = MARK_CREAM
  context.beginPath()
  roundedRect(context, tileStart, tileStart, tile, tile, tile * LOGO_CORNER)
  context.fill()

  // The mark's two paths are written in their own box (`MARK_BOX`): bring that box onto the middle
  // of the tile, at the share of it the page gives it (`MARK_ON_TILE`).
  const rose = tile * MARK_ON_TILE
  const roseStart = QUIET + centre - rose / 2
  context.save()
  context.translate(roseStart, roseStart)
  context.scale(rose / MARK_BOX.side, rose / MARK_BOX.side)
  context.translate(-MARK_BOX.x, -MARK_BOX.y)
  context.fillStyle = MARK_NAVY
  context.fill(new Path2D(MARK_ROSE), 'evenodd')
  context.fillStyle = MARK_RED
  context.fill(new Path2D(MARK_NEEDLE_AND_HEART))
  context.restore()
}
