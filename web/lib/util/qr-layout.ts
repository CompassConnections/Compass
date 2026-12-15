import qrcode from 'qrcode-generator'

/**
 * Where everything in a Compass QR code goes, in module units.
 *
 * One description for two painters: the SVG on the page (`web/components/widgets/qr-code.tsx`) and
 * the PNG a member downloads for a flyer (`qr-paint.ts`, for `qr-download.ts`). The numbers below
 * were each measured by decoding the result (see the note on the component), so the file that is
 * printed must not be a second drawing with numbers of its own: both read this.
 *
 * It takes an address that has already been through `compassUrl`. The check stays with the callers,
 * which is where "not ours, so no code" has to be decided.
 */

/** Modules of clear space around the code. Four is the spec minimum. */
export const QUIET = 4

/** Side of the logo knockout, as a fraction of the code's side — so it occludes ~10% of the code's
 *  area, against level H's ~30% budget. This is the largest value that still decoded at every test
 *  size; the mark is barely legible below it, and past it the margin stops being comfortable. */
export const LOGO_FRACTION = 0.32

/** From `web/public/favicon.svg` — the same navy the mark itself is drawn in. */
export const MODULE_COLOR = '#1d384b'

/** Corner radius of a data module, in module units. 0.5 would be a circle; 0.4 is as soft as this
 *  survived decoding at 96px in testing, and 0.5 did not. */
export const MODULE_RADIUS = 0.4

/** Corner radius of the 3×3 centre of a finder eye. The ring around it stays square. */
export const EYE_DOT_RADIUS = 0.6

/** Corner radius of the light plate under the mark, as a fraction of its side. Until 2026-12-15 it
 *  was also the radius of a cream tile the mark sat on (see `MARK_ON_PLATE`). */
export const LOGO_CORNER = 0.22

/** Side of the mark's box as a fraction of the plate's. The mark is drawn straight on the white plate
 *  since 2026-12-15. Before, it sat on a cream rounded tile, the app icon's, that took 0.74 of the
 *  plate, and the rose was left with 0.59 of it: about 31px in a 200px code, hard to make out, and a
 *  beige square in a code that is otherwise navy on white. Without the tile the rose has the room:
 *  at 0.8 it is 42px, and its four points stop more than a module short of the plate's edge, which
 *  is itself half a module clear of the nearest data. Larger than this and the east and west points
 *  come up against the modules. A scanner sees no difference: what the logo costs the code is the
 *  knockout (`LOGO_FRACTION`), and that has not moved. */
export const MARK_ON_PLATE = 0.9

export type QrLayout = {
  /** Modules per side of the code itself. */
  count: number
  /** Side of the whole drawing: the code and its quiet zone. */
  size: number
  /** Dark data modules as `[row, col]`, without the finder eyes and without those under the logo. */
  modules: [number, number][]
  /** Top-left `[row, col]` of the three 7×7 finder eyes. */
  eyes: [number, number][]
  /** The middle of the code, in modules from its own top-left (not counting the quiet zone). */
  centre: number
  /** Side of the light plate under the mark. */
  plate: number
  /** Side of the mark on that plate: of the square its two paths are drawn in (`MARK_BOX`). */
  mark: number
}

export function qrLayout(href: string, logo = true): QrLayout {
  // qrcode-generator's default byte encoder is Latin-1, so a non-ASCII character would be
  // encoded as a single byte and come back mangled from any scanner decoding UTF-8. Percent-
  // encoding first sidesteps that and is what a URL should look like anyway — but only when
  // there is something to encode, or an already-escaped URL would get its `%`s doubled.
  // (The canonical address is already escaped; the test stays for whatever a parser lets through.)
  const payload = /[^\x20-\x7e]/.test(href) ? encodeURI(href) : href

  const qr = qrcode(0, 'H')
  qr.addData(payload)
  qr.make()

  const count = qr.getModuleCount()

  // The three 7×7 finder patterns, drawn by hand by both painters so they can have their own geometry.
  const isFinder = (row: number, col: number) =>
    (row < 7 && col < 7) || (row < 7 && col >= count - 7) || (row >= count - 7 && col < 7)

  // Half-side of the knockout in module units, plus a half-module so no data dot pokes out from
  // under the plate's edge.
  const knockout = (count * LOGO_FRACTION) / 2 + 0.5
  const centre = count / 2
  const underLogo = (row: number, col: number) =>
    logo && Math.abs(row + 0.5 - centre) < knockout && Math.abs(col + 0.5 - centre) < knockout

  const modules: [number, number][] = []
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (qr.isDark(row, col) && !isFinder(row, col) && !underLogo(row, col)) {
        modules.push([row, col])
      }
    }
  }

  const plate = count * LOGO_FRACTION

  return {
    count,
    size: count + QUIET * 2,
    modules,
    eyes: [
      [0, 0],
      [0, count - 7],
      [count - 7, 0],
    ],
    centre,
    plate,
    mark: plate * MARK_ON_PLATE,
  }
}
