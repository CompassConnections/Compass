import {compassUrl} from './compass-url'
import {downloadBinaryFile} from './download'
import {qrLayout} from './qr-layout'
import {paintQr, qrCellSize} from './qr-paint'

/**
 * The QR code as a PNG file, for a member who puts it on a flyer, a poster or a slide (Martin,
 * 2026-12-15). The code on `/referrals` is there to be scanned off the screen; this is the same code
 * in a form that can leave the page.
 *
 * **A PNG, and a large one.** A flyer is made in Canva, Word, Google Docs or a slide tool, and a PNG
 * is the one format all of them place without a question. About 1800px a side prints sharp at 15cm,
 * which is more than a flyer gives a code.
 *
 * **Painted on a canvas from `qrLayout`, not rasterised from the page's SVG.** Turning the SVG into
 * a picture means serialising an element that has to be on the page, loading it back as an image and
 * waiting for that, to end with a file whose size and corners are the page's. Painting the layout
 * directly has no such steps and nothing to load: the mark in the middle is two paths
 * (`web/components/compass-mark.tsx`), not a picture. The cost is a second painter, which is why the
 * numbers are shared (`qr-layout.ts`) and why `paintQr` (`qr-paint.ts`) follows the component shape for
 * shape: full-size rounded modules, square finder rings, the plate, the cream tile, the mark.
 *
 * **Each module is a whole number of pixels**, so its edges fall on pixel boundaries and the print is
 * as crisp as the format allows. That makes the side "about" 1800: 45 units at 40px, 49 at 37px.
 *
 * **The plate is a plain white square here**, where the page rounds its corners. On a page the
 * corners show the page behind them; in a file they would be transparent, and transparent is black
 * in more than one viewer and printer driver.
 *
 * **Decoded before it shipped**, like the page's code: the file a browser saved was read by OpenCV's
 * detector at its full size and scaled down to 1200, 720, 360, 240, 180 and 144px, and stopped
 * reading below that, which is the floor measured for the code on the page. Run that again after a
 * change to `paintQr`: the unit tests check what is drawn, not that a phone reads it.
 */

/**
 * The code for a Compass address as PNG bytes, or `null` for any other address (`compassUrl`, like
 * every QR code the site draws). Browser only.
 */
export async function qrCodePngBlob(url: string): Promise<Blob | null> {
  const href = compassUrl(url)
  if (!href) return null

  const layout = qrLayout(href)
  const cell = qrCellSize(layout)

  const canvas = document.createElement('canvas')
  canvas.width = layout.size * cell
  canvas.height = layout.size * cell
  const context = canvas.getContext('2d')
  if (!context) throw new Error('No 2D canvas context for the QR code')
  paintQr(context, layout, cell)

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('The QR code canvas gave no PNG')
  return blob
}

/**
 * Saves the code as a file: a download in a browser, the share sheet in the apps (`downloadBinaryFile`).
 * Returns false when there is no code to save, because the address is not Compass's.
 */
export async function downloadQrCode(url: string, filename: string) {
  const blob = await qrCodePngBlob(url)
  if (!blob) return false
  await downloadBinaryFile(filename, blob)
  return true
}
