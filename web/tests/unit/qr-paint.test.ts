import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {
  MARK_BOX,
  MARK_NAVY,
  MARK_NEEDLE_AND_HEART,
  MARK_RED,
  MARK_ROSE,
} from 'web/components/compass-mark'
import {QRCode} from 'web/components/widgets/qr-code'
import {MODULE_COLOR, MODULE_RADIUS, qrLayout, QUIET} from 'web/lib/util/qr-layout'
import {paintQr, qrCellSize, QrPainterContext} from 'web/lib/util/qr-paint'

/**
 * The PNG a member downloads from `/referrals` is painted on a canvas, by another painter than the
 * one that draws the SVG on the page. A printed code that does not scan is found out after the flyers
 * are printed, so these pin the painter to the same layout and the same measured shapes as the page's
 * code (see `qr-code.test.ts` for why each shape matters).
 *
 * There is no canvas in this environment: the painter gets a recorder and the tests read what it was
 * asked to draw. That the saved file decodes was measured in a browser when this was built (see
 * `web/lib/util/qr-download.ts`), and is not something these can tell.
 */

const URL = 'https://www.compassmeet.com/?referrer=alice'

type Call = {name: string; args: unknown[]; fillStyle: unknown}

function recorder() {
  const calls: Call[] = []
  const state: Record<string, unknown> = {}
  const context = new Proxy(state, {
    get: (target, key: string) =>
      key in target
        ? target[key]
        : (...args: unknown[]) => {
            calls.push({name: key, args, fillStyle: target.fillStyle})
          },
    set: (target, key: string, value) => {
      target[key] = value
      return true
    },
  }) as unknown as QrPainterContext
  const named = (name: string) => calls.filter((call) => call.name === name)
  return {context, calls, named, state}
}

// The mark is two `Path2D`s, which this environment does not have: one that remembers its path.
class FakePath {
  constructor(readonly d: string) {}
}
beforeAll(() => {
  ;(globalThis as any).Path2D = FakePath
})
afterAll(() => {
  delete (globalThis as any).Path2D
})

describe('qrLayout', () => {
  it('leaves the finder eyes and the middle to the painters', () => {
    const layout = qrLayout(URL)
    const {count, modules} = layout

    const inEye = ([row, col]: [number, number]) =>
      (row < 7 && col < 7) || (row < 7 && col >= count - 7) || (row >= count - 7 && col < 7)
    expect(modules.some(inEye)).toBe(false)

    const middle = Math.floor(count / 2)
    expect(modules.some(([row, col]) => row === middle && col === middle)).toBe(false)
    expect(qrLayout(URL, false).modules.length).toBeGreaterThan(modules.length)
  })

  it('is the layout the page draws', () => {
    // One rect per data module, at the same place: the file and the page are the same code.
    const svg = renderToStaticMarkup(createElement(QRCode, {url: URL}))
    const drawn = [...svg.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="1" height="1"/g)].map(
      (m) => [Number(m[2]) - QUIET, Number(m[1]) - QUIET],
    )
    expect(drawn).toEqual(qrLayout(URL).modules)
  })
})

describe('paintQr', () => {
  it('gives every module a whole number of pixels, for a file of about 1800px', () => {
    const layout = qrLayout(URL)
    const cell = qrCellSize(layout)
    expect(Number.isInteger(cell)).toBe(true)
    expect(layout.size * cell).toBeGreaterThan(1700)
    expect(layout.size * cell).toBeLessThan(1900)

    const {context, named} = recorder()
    paintQr(context, layout, cell)
    expect(named('setTransform')[0].args).toEqual([cell, 0, 0, cell, 0, 0])
  })

  it('paints the quiet zone white before anything else, over the whole file', () => {
    const layout = qrLayout(URL)
    const {context, calls} = recorder()
    paintQr(context, layout, 40)

    const first = calls.find((call) => call.name !== 'setTransform')
    expect(first).toMatchObject({
      name: 'fillRect',
      args: [0, 0, layout.size, layout.size],
      fillStyle: '#ffffff',
    })
  })

  it('draws each data module full size, rounded, in the navy, inside the quiet zone', () => {
    const layout = qrLayout(URL, false)
    const {context, named} = recorder()
    paintQr(context, layout, 40, false)

    // A rounded rectangle is one `moveTo` and four `arcTo`: every module, then the three eye centres.
    const starts = named('moveTo')
    expect(starts).toHaveLength(layout.modules.length + 3)

    const moduleStarts = starts.slice(0, layout.modules.length)
    expect(moduleStarts.map((call) => call.args)).toEqual(
      layout.modules.map(([row, col]) => [QUIET + col + MODULE_RADIUS, QUIET + row]),
    )
    for (const call of named('arcTo').slice(0, layout.modules.length * 4)) {
      expect(call.args[4]).toBe(MODULE_RADIUS)
    }

    const coords = moduleStarts.flatMap((call) => call.args as number[])
    expect(Math.min(...coords)).toBeGreaterThanOrEqual(QUIET)
    expect(Math.max(...coords)).toBeLessThan(layout.size - QUIET)

    // The first fill after the white ground is the modules' one path.
    expect(named('fill')[0].fillStyle).toBe(MODULE_COLOR)
  })

  it('draws the three finder rings as square strokes one module thick', () => {
    // Square corners are what makes the code scan (see qr-code.test.ts): a mitred `strokeRect`.
    const layout = qrLayout(URL)
    const {context, named, state} = recorder()
    paintQr(context, layout, 40)

    expect(named('strokeRect').map((call) => call.args)).toEqual(
      layout.eyes.map(([row, col]) => [QUIET + col + 0.5, QUIET + row + 0.5, 6, 6]),
    )
    expect(state.lineWidth).toBe(1)
    expect(state.lineJoin).toBe('miter')
    expect(state.strokeStyle).toBe(MODULE_COLOR)
  })

  it('puts the mark in the middle, straight on a white plate', () => {
    const layout = qrLayout(URL)
    const {context, named} = recorder()
    paintQr(context, layout, 40)

    // After the modules' one path and the three eye centres: the plate, then the mark's two paths,
    // and nothing between them (the cream tile of the app icon was there until 2026-12-15).
    expect(named('fill')).toHaveLength(4 + 3)
    const fills = named('fill').slice(-3)
    expect(fills.map((call) => call.fillStyle)).toEqual(['#ffffff', MARK_NAVY, MARK_RED])
    // The rose has holes: without `evenodd` it is a navy disc.
    expect(fills[1].args).toEqual([new FakePath(MARK_ROSE), 'evenodd'])
    expect(fills[2].args).toEqual([new FakePath(MARK_NEEDLE_AND_HEART)])

    // The mark's box lands centred, at the side the layout gives it.
    const rose = layout.mark
    const start = QUIET + layout.centre - rose / 2
    expect(named('translate').map((call) => call.args)).toEqual([
      [start, start],
      [-MARK_BOX.x, -MARK_BOX.y],
    ])
    expect(named('scale')[0].args).toEqual([rose / MARK_BOX.side, rose / MARK_BOX.side])
    // And the scale does not leak into anything painted after it.
    expect(named('save')).toHaveLength(1)
    expect(named('restore')).toHaveLength(1)
  })

  it('paints nothing in the middle of a code made without the logo', () => {
    const layout = qrLayout(URL, false)
    const {context, named} = recorder()
    paintQr(context, layout, 40, false)

    expect(named('translate')).toHaveLength(0)
    // The modules' one path and the three eye centres, all navy.
    expect(named('fill')).toHaveLength(4)
    for (const call of named('fill')) expect(call.fillStyle).toBe(MODULE_COLOR)
  })
})
