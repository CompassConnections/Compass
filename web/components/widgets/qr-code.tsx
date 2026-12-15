import {useMemo} from 'react'
import {CompassMark, MARK_CREAM, MARK_ON_TILE} from 'web/components/compass-mark'
import {compassUrl} from 'web/lib/util/compass-url'
import {
  EYE_DOT_RADIUS,
  LOGO_CORNER,
  MODULE_COLOR,
  MODULE_RADIUS,
  qrLayout,
  QUIET,
} from 'web/lib/util/qr-layout'

/**
 * A QR code, drawn here rather than fetched as a PNG from someone else's server.
 *
 * **Why it stopped being an `<img>`.** This used to be a nine-line wrapper around
 * `api.qrserver.com`, which had three problems and no upside. It put the encoded URL on a third
 * party's servers — and on `/referrals` that URL carries the member's own username, which is not a
 * thing a site whose whole argument is transparency should be quietly shipping to goqr.me. It
 * needed the network, so the code was a broken image inside the native app, which is exactly where
 * someone is most likely to be showing their phone to another person. And it was a flat raster with
 * nothing to style. Generating the matrix locally costs ~12KB gzipped and fixes all three.
 *
 * **The design constraints are not negotiable, and they're why this looks the way it does:**
 * - **Error correction H.** A logo over the middle destroys codewords; level H tolerates ~30% loss,
 *   the default L tolerates 7% and would simply stop scanning.
 * - **The logo covers ~10% of the code's area** (a square 32% of the side). Comfortably inside H's
 *   budget, and centred — never over the three finder eyes or the timing runs between them.
 * - **A four-module quiet zone.** Part of the spec, routinely lost to someone tightening padding,
 *   and its absence is the single most common reason a nice-looking code won't scan.
 * - **Dark-on-light in both themes.** Inverting for dark mode is legal in the spec and unreliable
 *   in the wild, so the plate stays light and the modules stay navy no matter what the page does.
 *   These are the two colours here not taken from the theme tokens, deliberately.
 * - **Navy modules, not amber.** Brand amber on white measures about 3:1, which is where cheap
 *   scanners in bad light start failing. The favicon's navy is ~11:1. The amber lives in the logo.
 *
 * **Every styling choice here was decoded before it shipped**, by rasterising the rendered SVG and
 * running OpenCV's detector over it at 96/120/144/180/360/720px. That is a stricter reader than a
 * phone camera, so passing it is margin rather than proof — but two of the three "obviously fine"
 * decorative choices failed it outright, which is the whole reason the geometry below looks
 * conservative. See the notes on the finder eyes and on the module shape.
 *
 * One measured limit worth knowing: at this URL length the code is version 5 (37 modules), and
 * below about 144px it stops resolving cleanly no matter how it's styled — roughly 3px per module
 * is the floor. `/referrals` renders at 144 and `/download` at 180, so both clear it, but don't
 * shrink either without re-running the check. A shorter URL is the real lever if you ever need a
 * smaller code: fewer characters means a lower version means fatter modules.
 *
 * **Only Compass's own addresses** (2026-11-29). The code carries the Compass mark, so it is drawn
 * for the production site, the dev site and a local machine, and for nothing else: any other
 * address renders nothing. The check is here and not in the callers, so that no page can draw a
 * Compass code to someone else's site, and `/referrals`, whose field a member can edit, says why
 * the code is gone. See `compassUrl` for what counts and why the canonical address is what is
 * encoded.
 *
 * **The geometry lives in `web/lib/util/qr-layout.ts`** (2026-12-15): the quiet zone, the knockout,
 * the colour and the radii, with the notes on why each has the value it has. `/referrals` lets a
 * member download the code as a PNG for a flyer (`qr-download.ts`), drawn on a canvas
 * (`qr-paint.ts`), and the file that gets printed has to be this code and not a lookalike. Change a
 * number there and both follow; change how something is drawn here and change it in `paintQr` too.
 */

export function QRCode(props: {
  url: string
  className?: string
  width?: number
  height?: number
  /** Set false for a code that has to survive being printed small, or scanned in poor light. */
  logo?: boolean
}) {
  const {url, className, width = 200, height = 200, logo = true} = props

  // Ours, in its canonical form, or nothing (see the note above and `compassUrl`).
  const href = useMemo(() => compassUrl(url), [url])

  // The matrix and where everything goes (`qrLayout`): the dark modules it returns already leave out
  // the finder eyes, drawn by hand below, and what the logo covers.
  const layout = useMemo(() => (href ? qrLayout(href, logo) : null), [href, logo])

  if (!href || !layout) return null

  const {size, modules, eyes, centre, plate, mark} = layout
  // Side of the rose on its cream tile (see `MARK_ON_TILE`).
  const rose = mark * MARK_ON_TILE

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      width={width}
      height={height}
      className={className}
      role="img"
      aria-label={`QR code for ${href}`}
      shapeRendering="geometricPrecision"
    >
      {/* The quiet zone is this rect's margin, so it has to be painted — a transparent code on a
          tinted card has no quiet zone at all, whatever the maths says. */}
      <rect width={size} height={size} fill="#ffffff" rx={1.5} />

      <g fill={MODULE_COLOR}>
        {/* Full-size modules with rounded corners, NOT inset dots. Shrinking a module to 0.88 to
            get separated dots is the prettier idea and it measurably costs decoding: the inset
            version failed to decode at 720px in testing, where this one reads at every size from
            144px up. Rounding alone is free — adjacent modules still touch, so runs merge into
            soft-cornered blobs and the code keeps its ink. */}
        {modules.map(([row, col]) => (
          <rect
            key={`${row}-${col}`}
            x={QUIET + col}
            y={QUIET + row}
            width={1}
            height={1}
            rx={MODULE_RADIUS}
          />
        ))}

        {/* Finder eyes: a square 7×7 ring with a 3×3 centre, drawn as two rects instead of 33
            individual modules so the corners stay crisp.

            **The outer ring is square on purpose and must stay square.** Rounding it is the single
            most tempting change on this component and the one that breaks it: detection scans lines
            across these three patterns looking for a 1:1:3:1:1 dark-light ratio, and off-centre
            scan lines through a rounded-detail ring return the wrong ratio. Measured, at four render
            sizes — a 1.75-module corner radius (which is what "make it look like a modern QR"
            produces) failed to decode at every size tested; 1.0 failed at three of four; 0.5 failed
            at one; only 0 decoded everywhere. The inner dot is off the critical path, so it gets
            the softening instead. */}
        {eyes.map(([row, col]) => (
          <g key={`eye-${row}-${col}`} transform={`translate(${QUIET + col} ${QUIET + row})`}>
            <rect
              x={0.5}
              y={0.5}
              width={6}
              height={6}
              fill="none"
              stroke={MODULE_COLOR}
              strokeWidth={1}
            />
            <rect x={2} y={2} width={3} height={3} rx={EYE_DOT_RADIUS} />
          </g>
        ))}
      </g>

      {logo && (
        <>
          {/* A light plate under the mark: the app icon is cream-on-navy and would otherwise sit
              directly against data modules with nothing separating the two. */}
          <rect
            x={QUIET + centre - plate / 2}
            y={QUIET + centre - plate / 2}
            width={plate}
            height={plate}
            rx={plate * LOGO_CORNER}
            fill="#ffffff"
          />
          {/* The mark on its cream tile, as in the app icon, drawn here as vector shapes since
              2026-12-15. Until then this was an `<image>` of `/icons/icon-192x192.png`: a 192px
              raster with stepped edges, shown about 40px wide, which looked rough beside modules
              that are drawn as shapes. That PNG was a bundled asset, so that it resolved inside the
              native app's static export too — the one place the old remote-PNG version rendered
              nothing at all. Shapes in the page resolve everywhere, and need no clip path for the
              tile's corners. */}
          <rect
            x={QUIET + centre - mark / 2}
            y={QUIET + centre - mark / 2}
            width={mark}
            height={mark}
            rx={mark * LOGO_CORNER}
            fill={MARK_CREAM}
          />
          <CompassMark
            x={QUIET + centre - rose / 2}
            y={QUIET + centre - rose / 2}
            width={rose}
            height={rose}
          />
        </>
      )}
    </svg>
  )
}
