import {compassUrl} from 'web/lib/util/compass-url'
import {downloadBinaryFile} from 'web/lib/util/download'
import {qrLayout} from 'web/lib/util/qr-layout'
import {paintQr} from 'web/lib/util/qr-paint'

import {type FlyerLayout, type FlyerModel, type FlyerPaper} from './model'
import {FLYER_FONTS, paintFlyer, SHEETS} from './paint'
import {jpegPdf} from './pdf'

/**
 * The flyer as a canvas, and as a file (docs/invite-flyers.md §5, §6). Browser only.
 *
 * The page calls `paintFlyerOn` for the preview, at the size of the screen, and `downloadFlyer` for
 * the file, at 300 dots an inch. Both go through `paintFlyer`, so the two cannot differ.
 */

/** Dots an inch of the file. A4 is then 2480 by 3508 pixels, well under what a phone's canvas holds. */
const FILE_DPI = 300

/**
 * The faces the painter draws in, loaded. A canvas draws in a fallback face, without a word, when
 * the one it was asked for has not arrived, so the first paint waits for this. It never fails: a
 * phone offline prints in the fallback faces, which is better than no flyer.
 */
export async function loadFlyerFonts() {
  if (typeof document === 'undefined' || !document.fonts) return
  await Promise.all(FLYER_FONTS.map((font) => document.fonts.load(font).catch(() => undefined)))
}

/**
 * The code for the flyer's link on a canvas of its own, at least `side` pixels wide, or `null` for an
 * address that is not Compass's (`compassUrl`, like every code the site draws). Each module is a
 * whole number of pixels, as in the code's own file (`qr-download.ts`).
 */
export function flyerQrCanvas(url: string, side: number): HTMLCanvasElement | null {
  const href = compassUrl(url)
  if (!href) return null
  const layout = qrLayout(href)
  const cell = Math.max(1, Math.ceil(side / layout.size))
  const canvas = document.createElement('canvas')
  canvas.width = layout.size * cell
  canvas.height = layout.size * cell
  const context = canvas.getContext('2d')
  if (!context) throw new Error('No 2D canvas context for the QR code')
  paintQr(context, layout, cell)
  return canvas
}

/**
 * Draws the flyer on `canvas`, `pixelWidth` pixels wide: the canvas takes the sheet's proportions.
 * Returns false when there is no code to draw, and then draws nothing.
 */
export function paintFlyerOn(
  canvas: HTMLCanvasElement,
  args: {model: FlyerModel; paper: FlyerPaper; layout: FlyerLayout; pixelWidth: number},
) {
  const {model, paper, layout, pixelWidth} = args
  const sheet = SHEETS[paper]
  const pxPerPoint = pixelWidth / sheet.width
  // The code is 174 points wide on a poster and half that on a handout.
  const qr = flyerQrCanvas(model.url, 174 * pxPerPoint * (layout === 'handouts' ? 0.5 : 1))
  if (!qr) return false
  canvas.width = Math.round(pixelWidth)
  canvas.height = Math.round(sheet.height * pxPerPoint)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('No 2D canvas context for the flyer')
  paintFlyer(context, {model, paper, layout, pxPerPoint, qr})
  return true
}

const canvasBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error(`The flyer canvas gave no ${type}`))),
      type,
      quality,
    ),
  )

/**
 * Saves the flyer: a download in a browser, the share sheet in the apps (`downloadBinaryFile`).
 *
 * The PDF holds the sheet as a JPEG at high quality, whose bytes a PDF stores as they are (`pdf.ts`).
 * The PNG is the same sheet without loss, for a member who posts it or keeps working on it.
 *
 * Returns false when there is no code to draw, because the address is not Compass's.
 */
export async function downloadFlyer(args: {
  model: FlyerModel
  paper: FlyerPaper
  layout: FlyerLayout
  format: 'pdf' | 'png'
  filename: string
}) {
  const {model, paper, layout, format, filename} = args
  await loadFlyerFonts()
  const sheet = SHEETS[paper]
  const canvas = document.createElement('canvas')
  const pixelWidth = Math.round((sheet.width / 72) * FILE_DPI)
  if (!paintFlyerOn(canvas, {model, paper, layout, pixelWidth})) return false

  if (format === 'png') {
    await downloadBinaryFile(filename, await canvasBlob(canvas, 'image/png'))
    return true
  }
  const jpeg = await canvasBlob(canvas, 'image/jpeg', 0.95)
  await downloadBinaryFile(
    filename,
    jpegPdf({
      jpeg: new Uint8Array(await jpeg.arrayBuffer()),
      pixelWidth: canvas.width,
      pixelHeight: canvas.height,
      pageWidth: sheet.width,
      pageHeight: sheet.height,
      title: 'Compass flyer',
    }),
  )
  return true
}
