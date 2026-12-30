/**
 * The mobile app's opening screen (`web/lib/native-splash.ts`): when it opens, and that the mark is
 * the same one in the three places that draw it. The handover from Android's launch screen to the
 * web page is invisible only while the two marks are at the same place and size.
 */

import {readFileSync} from 'fs'
import {join} from 'path'
import {
  createSplashGate,
  heartIsAtRest,
  MAX_SPLASH_MS,
  NATIVE_SPLASH_CLASS,
  NATIVE_SPLASH_HEAD_SCRIPT,
  NATIVE_SPLASH_KEY,
  NATIVE_SPLASH_PAINTED_SCRIPT,
  NATIVE_SPLASH_STYLE,
  SPLASH_BEAT_MS,
  SPLASH_BEAT_PART,
  SPLASH_BEAT_SCALE,
  SPLASH_CREAM,
  SPLASH_HEART_MIDDLE,
  SPLASH_LAST_BEAT_MS,
  SPLASH_LAST_BEAT_SCALE,
  SPLASH_LEAD_MS,
  SPLASH_LINE_MS,
  SPLASH_MARK_BOX,
  SPLASH_MARK_HEART,
  SPLASH_MARK_HEART_ONLY,
  SPLASH_MARK_NEEDLE,
  SPLASH_MARK_ROSE,
  SPLASH_MARK_SCALE,
  SPLASH_MARK_TRANSLATE,
  SPLASH_NAVY,
  SPLASH_PRESS_INTO_BEAT_MS,
  SPLASH_PRESS_MS,
  SPLASH_PRESS_SCALE,
  SPLASH_SLIDE_MS,
  SPLASH_STEADY_LIMIT_MS,
  whenFramesAreSteady,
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

describe('the opening', () => {
  it('runs in order: the shrinking away, the line, the halves', () => {
    const pressAt = SPLASH_LEAD_MS + SPLASH_PRESS_INTO_BEAT_MS
    const lineAt = pressAt + SPLASH_PRESS_MS
    expect(NATIVE_SPLASH_STYLE).toContain(
      `.ns-open span{animation:ns-press ${SPLASH_PRESS_MS}ms cubic-bezier(.4,0,.8,.6) ${pressAt}ms forwards}`,
    )
    expect(NATIVE_SPLASH_STYLE).toContain(`ease-out ${lineAt}ms,opacity`)
    expect(NATIVE_SPLASH_STYLE).toContain(`cubic-bezier(.65,0,.35,1) ${lineAt + SPLASH_LINE_MS}ms}`)
    // About a second from ready to open.
    expect(lineAt + SPLASH_LINE_MS + SPLASH_SLIDE_MS).toBeLessThanOrEqual(1100)
  })

  it('has the mark gone before the line starts: the halves part plain, and the heart is never cut', () => {
    expect(NATIVE_SPLASH_STYLE).toContain(
      `@keyframes ns-press{55%{opacity:1}to{transform:scale(${SPLASH_PRESS_SCALE});opacity:0}}`,
    )
    // `forwards` keeps it gone, and the line waits for the end of it.
    expect(NATIVE_SPLASH_STYLE).toMatch(/\.ns-open span\{animation:ns-press [^}]* forwards\}/)
    // It shrinks away: all the way down, not to a smaller mark.
    expect(SPLASH_PRESS_SCALE).toBe(0)
  })

  it('beats the heart while the app loads, in one slow gentle swell with a rest', () => {
    expect(NATIVE_SPLASH_STYLE).toContain(
      `.ns-live .ns-h{animation:ns-beat ${SPLASH_BEAT_MS}ms ease-in-out infinite}`,
    )
    const beat = NATIVE_SPLASH_STYLE.split('\n').find((line) =>
      line.startsWith('@keyframes ns-beat'),
    )
    // At rest at both ends, so a beat that repeats does not jump, and for most of the time.
    expect(beat).toContain(`0%,${SPLASH_BEAT_PART * 100}%,to{transform:none}`)
    // One swell, with no sharp peak: a hold of a third of a second in it is hard to see.
    expect(beat?.match(/scale\(/g)).toHaveLength(1)
    expect(beat).toContain(`${SPLASH_BEAT_PART * 50}%{transform:scale(${SPLASH_BEAT_SCALE})}`)
    expect(SPLASH_BEAT_SCALE).toBeLessThanOrEqual(1.08)
    // Half a swell, up or down, takes at least 0.4 s.
    expect((SPLASH_BEAT_MS * SPLASH_BEAT_PART) / 2).toBeGreaterThanOrEqual(400)
    // Nothing takes the beat away when the overlay opens: a beat under way is not cut.
    expect(NATIVE_SPLASH_STYLE).not.toMatch(/\.ns-open \.ns-h\{[^}]*animation/)
  })

  it('shrinks the mark away together with a last beat', () => {
    // The last beat is the same heart, a little quicker and larger, and ends at rest.
    expect(NATIVE_SPLASH_STYLE).toContain(
      `.ns-last .ns-h{animation:ns-last ${SPLASH_LAST_BEAT_MS}ms ease-in-out ${SPLASH_LEAD_MS}ms}`,
    )
    expect(NATIVE_SPLASH_STYLE).toContain('@keyframes ns-last{0%,to{transform:none}')
    // The shrinking starts within the beat and after its start.
    expect(SPLASH_PRESS_INTO_BEAT_MS).toBeGreaterThan(0)
    expect(SPLASH_PRESS_INTO_BEAT_MS).toBeLessThan(SPLASH_LAST_BEAT_MS)
    expect(SPLASH_LAST_BEAT_SCALE).toBeGreaterThan(SPLASH_BEAT_SCALE)
    expect(SPLASH_LAST_BEAT_SCALE).toBeLessThanOrEqual(1.12)
  })

  it('starts a last beat only where the heart is at rest', () => {
    const beatEnds = SPLASH_BEAT_MS * SPLASH_BEAT_PART
    // In a beat: that one is the last, and it is left to finish.
    expect(heartIsAtRest(0)).toBe(false)
    expect(heartIsAtRest(beatEnds - 1)).toBe(false)
    expect(heartIsAtRest(SPLASH_BEAT_MS * 3 + 100)).toBe(false)
    // At rest: a last beat starts.
    expect(heartIsAtRest(beatEnds)).toBe(true)
    expect(heartIsAtRest(SPLASH_BEAT_MS - 1)).toBe(true)
    expect(heartIsAtRest(SPLASH_BEAT_MS * 2 + beatEnds + 50)).toBe(true)
  })

  it('moves nothing until the app says so, but the bail-out', () => {
    const idle = NATIVE_SPLASH_STYLE.split('\n').filter(
      (line) =>
        !['.ns-open', '.ns-live', '.ns-last'].some((cls) => line.includes(cls)) &&
        !line.startsWith('@keyframes'),
    )
    const moving = idle.filter((line) => /animation:|transition:/.test(line))
    expect(moving).toHaveLength(1)
    expect(moving[0]).toContain('ns-bail')
  })

  it('only fades with reduced motion', () => {
    const reduced = NATIVE_SPLASH_STYLE.split('@media (prefers-reduced-motion:reduce)')[1]
    expect(reduced).toContain(
      '.ns-live .ns-h,#native-splash.ns-last .ns-h,#native-splash.ns-open span{animation:none}',
    )
    expect(reduced).toContain('.ns-open i{transform:none;transition:none}')
  })

  it('beats the heart about its own middle, the same point in both halves', () => {
    const x = SPLASH_MARK_TRANSLATE[0] + SPLASH_HEART_MIDDLE[0] * SPLASH_MARK_SCALE
    const y = SPLASH_MARK_TRANSLATE[1] + SPLASH_HEART_MIDDLE[1] * SPLASH_MARK_SCALE
    expect(NATIVE_SPLASH_STYLE).toContain(
      `.ns-h{transform-origin:${+x.toFixed(2)}px ${+y.toFixed(2)}px`,
    )
    // On the centre line of the mark, which is the seam between the halves.
    expect(x).toBeCloseTo(SPLASH_MARK_BOX / 2, 1)
  })

  it('draws the heart apart from the north point, and both make the one path of the mark', () => {
    expect(SPLASH_MARK_NEEDLE + SPLASH_MARK_HEART_ONLY).toBe(SPLASH_MARK_HEART)
    expect(SPLASH_MARK_HEART_ONLY).toMatch(/^M352 267\.52/)
  })
})

describe('whenFramesAreSteady', () => {
  // Frames arrive at the given times; returns the time at which the opening started.
  const startedAt = (times: number[]) => {
    const queue = [...times]
    let clock = 0
    let started: number | undefined
    const pending: (() => void)[] = []
    whenFramesAreSteady({
      frame: (fn) => pending.push(fn),
      now: () => clock,
      run: () => (started = clock),
    })
    while (pending.length && queue.length) {
      clock = queue.shift() as number
      pending.shift()?.()
    }
    return started
  }

  it('starts after three frames on time when the page is free', () => {
    expect(startedAt([16, 33, 50, 66, 83])).toBe(50)
  })

  it('waits out a stall and counts the frames again after it', () => {
    // Two frames on time, then nothing for 400 ms while the content is drawn.
    expect(startedAt([16, 33, 433, 450, 466, 483, 500])).toBe(483)
  })

  it('starts at the limit when the frames never come on time', () => {
    const slow = Array.from({length: 30}, (_, i) => (i + 1) * 60)
    const at = startedAt(slow) as number
    expect(at).toBeGreaterThanOrEqual(SPLASH_STEADY_LIMIT_MS)
    expect(at).toBeLessThan(SPLASH_STEADY_LIMIT_MS + 60)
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
