/**
 * The mobile app's opening screen (`web/lib/native-splash.ts`): when it opens, and that the mark is
 * the same one in the three places that draw it. The handover from Android's launch screen to the
 * web page is invisible only while the two marks are at the same place and size.
 */

import {readFileSync} from 'fs'
import {join} from 'path'
import {
  createSplashGate,
  MAX_SPLASH_MS,
  NATIVE_SPLASH_CLASS,
  NATIVE_SPLASH_HEAD_SCRIPT,
  NATIVE_SPLASH_KEY,
  NATIVE_SPLASH_PAINTED_SCRIPT,
  NATIVE_SPLASH_STYLE,
  SPLASH_CREAM,
  SPLASH_MARK_BOX,
  SPLASH_MARK_HEART,
  SPLASH_MARK_ROSE,
  SPLASH_MARK_SCALE,
  SPLASH_MARK_TRANSLATE,
  SPLASH_NAVY,
} from 'web/lib/native-splash'

const root = join(__dirname, '../../..')
const read = (path: string) => readFileSync(join(root, path), 'utf8')

/** A gate on a clock and frames the test moves by hand. */
function makeGate(elapsedMs = 0) {
  const open = jest.fn()
  let frames: (() => void)[] = []
  const gate = createSplashGate({
    elapsedMs: () => elapsedMs,
    schedule: (fn, ms) => {
      const id = setTimeout(fn, ms)
      return () => clearTimeout(id)
    },
    afterFrames: (fn) => {
      frames.push(fn)
      return () => {
        frames = frames.filter((f) => f !== fn)
      }
    },
    open,
  })
  const drawFrames = () => {
    const due = frames
    frames = []
    due.forEach((fn) => fn())
  }
  return {gate, open, drawFrames}
}

describe('createSplashGate', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it('stays closed while the app has not rendered, whatever else is released', () => {
    const {gate, open, drawFrames} = makeGate()
    gate.hold('auth')
    gate.release('auth')
    drawFrames()
    expect(open).not.toHaveBeenCalled()
  })

  it('opens once nothing holds it and the page has drawn', () => {
    const {gate, open, drawFrames} = makeGate()
    gate.hold('auth')
    gate.release('boot')
    drawFrames()
    expect(open).not.toHaveBeenCalled()

    gate.release('auth')
    expect(open).not.toHaveBeenCalled()
    drawFrames()
    expect(open).toHaveBeenCalledTimes(1)
    expect(gate.isOpen()).toBe(true)
  })

  it('does not open between one hold going and the next one coming', () => {
    const {gate, open, drawFrames} = makeGate()
    gate.release('boot')
    gate.hold('auth')
    // Firebase answers, and the home page then waits for the member's spaces.
    gate.release('auth')
    gate.hold('home')
    drawFrames()
    expect(open).not.toHaveBeenCalled()

    gate.release('home')
    drawFrames()
    expect(open).toHaveBeenCalledTimes(1)
  })

  it('opens at the limit with holds still in place, and only once', () => {
    const {gate, open, drawFrames} = makeGate()
    gate.hold('auth')
    jest.advanceTimersByTime(MAX_SPLASH_MS - 1)
    expect(open).not.toHaveBeenCalled()
    jest.advanceTimersByTime(1)
    expect(open).toHaveBeenCalledTimes(1)

    gate.release('auth')
    gate.release('boot')
    drawFrames()
    expect(open).toHaveBeenCalledTimes(1)
  })

  it('counts the limit from the start of the page, not from when the script loaded', () => {
    const {open} = makeGate(1500)
    jest.advanceTimersByTime(MAX_SPLASH_MS - 1500 - 1)
    expect(open).not.toHaveBeenCalled()
    jest.advanceTimersByTime(1)
    expect(open).toHaveBeenCalledTimes(1)
  })

  it('opens at once when the page is already past the limit', () => {
    const {open} = makeGate(MAX_SPLASH_MS + 2000)
    jest.advanceTimersByTime(0)
    expect(open).toHaveBeenCalledTimes(1)
  })

  it('ignores a hold that comes after it has opened', () => {
    const {gate, open, drawFrames} = makeGate()
    gate.release('boot')
    drawFrames()
    expect(open).toHaveBeenCalledTimes(1)

    gate.hold('home')
    gate.release('home')
    drawFrames()
    jest.advanceTimersByTime(MAX_SPLASH_MS)
    expect(open).toHaveBeenCalledTimes(1)
  })
})

describe('the script in <head>', () => {
  const run = (env: {userAgent: string; capacitor?: boolean; shownBefore?: boolean}) => {
    const classes = new Set<string>()
    const store = new Map<string, string>()
    if (env.shownBefore) store.set(NATIVE_SPLASH_KEY, '1')
    const scope = {
      document: {
        documentElement: {
          classList: {
            add: (c: string) => classes.add(c),
            contains: (c: string) => classes.has(c),
          },
          style: {setProperty: jest.fn()},
        },
      },
      navigator: {userAgent: env.userAgent},
      window: env.capacitor ? {Capacitor: {isNativePlatform: () => true}} : {},
      sessionStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => store.set(k, v),
      },
      addEventListener: jest.fn(),
    }
    new Function(...Object.keys(scope), NATIVE_SPLASH_HEAD_SCRIPT)(...Object.values(scope))
    return {shown: classes.has(NATIVE_SPLASH_CLASS), store}
  }

  const chrome =
    'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36'

  it('never shows the overlay in a browser', () => {
    expect(run({userAgent: chrome}).shown).toBe(false)
    expect(run({userAgent: 'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Safari/604.1'}).shown).toBe(
      false,
    )
  })

  it('shows it in the Android app, and in a WebView that Capacitor says is native', () => {
    expect(run({userAgent: chrome + ' CompassAppWebView'}).shown).toBe(true)
    expect(run({userAgent: 'Mozilla/5.0 (iPhone) Mobile/15E148', capacitor: true}).shown).toBe(true)
  })

  it('shows it once in a session: a later page load opens without it', () => {
    const first = run({userAgent: chrome + ' CompassAppWebView'})
    expect(first.store.get(NATIVE_SPLASH_KEY)).toBe('1')
    expect(run({userAgent: chrome + ' CompassAppWebView', shownBefore: true}).shown).toBe(false)
  })
})

describe('the overlay', () => {
  it('is not displayed unless the class is on <html>', () => {
    expect(NATIVE_SPLASH_STYLE).toContain('#native-splash{display:none}')
    expect(NATIVE_SPLASH_STYLE).toContain(`.${NATIVE_SPLASH_CLASS} #native-splash{display:block`)
    expect(NATIVE_SPLASH_PAINTED_SCRIPT).toContain(`contains('${NATIVE_SPLASH_CLASS}'))return`)
  })
})

describe('the mark', () => {
  it('has the shapes of the favicon', () => {
    const favicon = read('web/public/favicon.svg')
    expect(favicon).toContain(`d="${SPLASH_MARK_ROSE}"`)
    expect(favicon).toContain(`d="${SPLASH_MARK_HEART}"`)
  })

  it('is the same on Android: shapes, square, scale, offset and colours', () => {
    const vector = read('android/app/src/main/res/drawable/splash_mark.xml')
    expect(vector).toContain(`android:pathData="${SPLASH_MARK_ROSE}"`)
    expect(vector).toContain(`android:pathData="${SPLASH_MARK_HEART}"`)
    expect(vector).toContain(`android:width="${SPLASH_MARK_BOX}dp"`)
    expect(vector).toContain(`android:viewportWidth="${SPLASH_MARK_BOX}"`)
    expect(vector).toContain(`android:scaleX="${SPLASH_MARK_SCALE}"`)
    expect(vector).toContain(`android:scaleY="${SPLASH_MARK_SCALE}"`)
    expect(vector).toContain(`android:translateX="${SPLASH_MARK_TRANSLATE[0]}"`)
    expect(vector).toContain(`android:translateY="${SPLASH_MARK_TRANSLATE[1]}"`)

    const colors = read('android/app/src/main/res/values/colors.xml').toLowerCase()
    expect(colors).toContain(`<color name="splash_background">${SPLASH_NAVY}</color>`)
    expect(colors).toContain(`<color name="splash_mark">${SPLASH_CREAM}</color>`)
  })

  it('stays inside the circle Android keeps of a splash icon', () => {
    // Every coordinate pair of the two paths, taken as the corners of the shapes: enough for the
    // points of the rose, which are what reaches furthest.
    const numbers = (SPLASH_MARK_ROSE + SPLASH_MARK_HEART).match(/-?\d+(\.\d+)?/g)!.map(Number)
    const xs = numbers.filter((n) => n > 3).sort((a, b) => a - b)
    const furthest = Math.max(
      ...[xs[0], xs[xs.length - 1]].flatMap((n) => [
        Math.abs(n * SPLASH_MARK_SCALE + SPLASH_MARK_TRANSLATE[0] - SPLASH_MARK_BOX / 2),
        Math.abs(n * SPLASH_MARK_SCALE + SPLASH_MARK_TRANSLATE[1] - SPLASH_MARK_BOX / 2),
      ]),
    )
    expect(furthest).toBeLessThan(96)
  })
})
