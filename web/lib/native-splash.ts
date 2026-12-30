/**
 * The opening of the mobile app: the launch screen, kept until the app is ready, then split open.
 *
 * Android and iOS show their own launch screen first: navy, with the compass mark in cream at the
 * centre (`AppTheme.NoActionBarLaunch` and `drawable/splash_mark.xml` on Android,
 * `LaunchScreen.storyboard` on iOS). The system takes it away as soon as the app has drawn anything,
 * which was an empty WebView, then the loading mark. So the page carries a copy of that screen: an
 * overlay in the served HTML, drawn with the first paint and before any JavaScript, with the mark at
 * the same place and size. The system's screen leaves over an identical one, and nothing is seen to
 * change. While the app loads the heart beats, as the app's loading mark does. When the app is
 * ready the mark shrinks away into the screen
 * and is gone, as a lock gives when it is released. Only then is a line drawn down the middle, and the two
 * halves, now plain navy, slide apart: the mark is never cut.
 *
 * The parts:
 *
 * - `NATIVE_SPLASH_STYLE`, `NativeSplashMarkup` (in `_document.tsx`) and the two inline scripts: the
 *   overlay itself. It is in the HTML of every page and hidden unless the script in `<head>` finds
 *   itself in the app, at the first page of the WebView's session (a later hard reload does not show
 *   it again). On the website it is never shown. It sits outside React's root, so hydration has
 *   nothing to compare it with.
 * - The gate (`createSplashGate`): the overlay opens once nothing holds it, for two frames in a row,
 *   or `MAX_SPLASH_MS` after the page started, whichever comes first. `AuthProvider` holds it until
 *   Firebase has answered, and the home page while it shows nothing but its loading mark
 *   (`useNativeSplashHold`). After the limit, which is long, it opens on whatever is there.
 * - The native side is told twice: `painted`, when the overlay has been drawn (Android keeps the
 *   system's screen up until then), and `opened`, when it is gone (the WebView and the window behind
 *   it go back to the page's colour).
 *
 * If the JavaScript never runs, a CSS animation takes the overlay away after `BAIL_S` seconds.
 */

export const NATIVE_SPLASH_ID = 'native-splash'
/** On `<html>` while the overlay is in the page. */
export const NATIVE_SPLASH_CLASS = 'native-splash'
/** In sessionStorage once this WebView session has shown the overlay. */
export const NATIVE_SPLASH_KEY = 'native-splash-shown'

/** The launch screen's colours, the same in light and dark mode. Also in the native projects. */
export const SPLASH_NAVY = '#001026'
export const SPLASH_CREAM = '#f6eddf'

/** The side of the square the mark is drawn in: Android's splash icon, 288dp. A CSS px is a dp. */
export const SPLASH_MARK_BOX = 288
/**
 * The mark in that square: the shapes of `web/public/favicon.svg`, scaled to fit the circle of 192dp
 * Android keeps of a splash icon. The same numbers are in `splash_mark.xml` (Android), and
 * `scripts/ios_splash_mark.mjs` (iOS) reads them from here; `tests/unit/native-splash.test.ts` holds
 * them together.
 */
export const SPLASH_MARK_SCALE = 0.27
export const SPLASH_MARK_TRANSLATE = [48.96, 51.66] as const
/** The rose and its ring (`.ink` in the favicon), filled with the even-odd rule. */
export const SPLASH_MARK_ROSE =
  'M365.94 119.42A233 233 0 0 1 508.62 179.49L544.12 155.72A3 3 0 0 1 548.28 159.88L524.51 195.38A233 233 0 0 1 583.54 325.98L692.69 349.56A2.5 2.5 0 0 1 692.69 354.44L583.54 378.02A233 233 0 0 1 524.51 508.62L548.28 544.12A3 3 0 0 1 544.12 548.28L508.62 524.51A233 233 0 0 1 374.14 583.95L354.45 676.95A2.5 2.5 0 0 1 349.55 676.95L329.86 583.95A233 233 0 0 1 195.38 524.51L159.88 548.28A3 3 0 0 1 155.72 544.12L179.49 508.62A233 233 0 0 1 120.46 378.02L11.31 354.44A2.5 2.5 0 0 1 11.31 349.56L120.46 325.98A233 233 0 0 1 179.49 195.38L155.72 159.88A3 3 0 0 1 159.88 155.72L195.38 179.49A233 233 0 0 1 338.06 119.42L334.16 142.96A209.8 209.8 0 0 0 144.54 320.78L226.94 302.98A42.97 42.97 0 0 0 241.46 333.16L96.5 352L276.82 375.44L323.53 416.36L352 574.1L380.47 416.36L427.18 375.44L607.5 352L462.54 333.16A42.97 42.97 0 0 0 477.06 302.98L559.46 320.78A209.8 209.8 0 0 0 369.84 142.96ZM559.46 383.22A209.8 209.8 0 0 1 379.21 560.03L404.69 439.73L453.36 468.97A1.2 1.2 0 0 0 455.01 467.32L422.28 412.85ZM144.54 383.22A209.8 209.8 0 0 0 324.79 560.03L299.31 439.73L250.64 468.97A1.2 1.2 0 0 1 248.99 467.32L281.72 412.85Z'
/** The north point and the heart (`.red` in the favicon). */
export const SPLASH_MARK_HEART =
  'M349.55 6.19A2.5 2.5 0 0 1 354.45 6.19L394.63 204.53L367.88 223.79L352 100L336.12 223.79L309.37 204.53ZM352 267.52C363.5 249.69 381.67 228.81 408.55 228.81C433.15 228.81 458.13 251.62 458.13 283.37C458.13 310.68 434.24 336.25 414.45 353.59L352 408.3L289.55 353.59C269.76 336.25 245.87 310.68 245.87 283.37C245.87 251.62 270.85 228.81 295.45 228.81C322.33 228.81 340.5 249.69 352 267.52Z'

/** The north point alone, and the heart alone: the heart is on a layer of its own, to beat. */
export const [SPLASH_MARK_NEEDLE, SPLASH_MARK_HEART_ONLY] = SPLASH_MARK_HEART.split(/(?<=Z)(?=M)/)
/** The middle of the heart, in the favicon's units: the point it beats about. */
export const SPLASH_HEART_MIDDLE = [352, 318] as const

/**
 * Nothing moves for this long after the overlay is told to open. A phone's WebView takes about a
 * tenth of a second to set the animated layers up and shows nothing new meanwhile, and an
 * animation that had begun would have lost its first frames.
 */
export const SPLASH_LEAD_MS = 150
/**
 * The heart beats while the app loads: one slow, gentle swell, then a rest, over this long. Slow
 * and gentle on purpose: a phone's WebView shows no new frame for about a third of a second while
 * the app's code runs, at a moment the page cannot choose, and a quick double beat was seen to
 * stop in the middle. A swell that moves this little in a third of a second hides it.
 */
export const SPLASH_BEAT_MS = 2000
/** The part of that time the swell takes; the heart is at rest for what is left. */
export const SPLASH_BEAT_PART = 0.45
/** How large the heart gets in a swell while the app loads, and in the last beat. */
export const SPLASH_BEAT_SCALE = 1.07
export const SPLASH_LAST_BEAT_SCALE = 1.1
/** The last beat, which the mark shrinks away with, is a little quicker and a little larger. */
export const SPLASH_LAST_BEAT_MS = 420
/**
 * The mark starts to shrink away this long into a beat, past its first swell: the last beat and
 * the shrinking go together.
 */
export const SPLASH_PRESS_INTO_BEAT_MS = 160

/**
 * Whether the heart is at rest, `ms` into its beating. The app is ready at any moment of the
 * beat. At rest, a last beat is started for the mark to shrink away with; in a beat, that beat is
 * the last one and is left to finish. Either way no beat is cut and the heart does not jump.
 */
export function heartIsAtRest(ms: number) {
  return ms % SPLASH_BEAT_MS >= SPLASH_BEAT_MS * SPLASH_BEAT_PART
}
/** The mark sinks into the screen: it shrinks away to nothing, and fades over the last of it. */
export const SPLASH_PRESS_MS = 240
export const SPLASH_PRESS_SCALE = 0
/** The line grows from the centre to the top and bottom. */
export const SPLASH_LINE_MS = 180
/** Then the halves slide off the screen. */
export const SPLASH_SLIDE_MS = 300
/** With reduced motion the overlay fades instead. */
export const SPLASH_FADE_MS = 200
/**
 * The longest the overlay stays, counted from the start of the page. A safety net and not the
 * rule: the overlay opens when the page's loading mark has gone, which for a member's home page
 * is when the grid has its grey placeholders (it does not wait for the profiles themselves). At
 * four seconds it sometimes opened on the loading mark. The limit is for a load that never ends,
 * and the native projects keep their launch background a few seconds longer than this
 * (`LAUNCH_BACKGROUND_LIMIT_MS`, `holdLaunchColour`).
 */
export const MAX_SPLASH_MS = 8000
/** Without JavaScript, the overlay leaves by itself after this long: past the limit and the opening. */
const BAIL_S = 12

const half = SPLASH_MARK_BOX / 2
const S = `#${NATIVE_SPLASH_ID}`
// When the mark starts to sink and when the line starts, from the moment the overlay is told to open.
const pressAt = SPLASH_LEAD_MS + SPLASH_PRESS_INTO_BEAT_MS
const lineAt = pressAt + SPLASH_PRESS_MS
// The heart's middle in the mark's square, in CSS px.
const heartAt = SPLASH_HEART_MIDDLE.map(
  (n, i) => `${+(SPLASH_MARK_TRANSLATE[i] + n * SPLASH_MARK_SCALE).toFixed(2)}px`,
).join(' ')

/**
 * Inlined in `<head>`. `display:none` unless the class is on `<html>`.
 *
 * The overlay itself has no background: the two halves are the whole picture, and the left one runs
 * one pixel under the right one so no seam can show between them. The opening then moves and fades
 * layers that are already drawn and repaints nothing. (With a navy background on the overlay, taken
 * off as the halves parted, a slow device showed navy behind the halves until it had drawn the
 * whole layer again.) `--ns-dy` moves the mark to the centre of the screen where the WebView is not
 * the whole screen (see the script below).
 *
 * Each half holds the whole mark in a `span`, cut by the half's edge, and in it two layers: the
 * compass and the heart (`.ns-h`). The heart beats once the overlay is `.ns-live`, which the app's
 * first script makes it when the page draws its frames on time: the system's screen has gone by
 * then, and it left over a still mark. When the app is ready the mark shrinks away together with
 * a beat: the one under way, or a last one started then (`.ns-last`, see `heartIsAtRest`).
 * The beat scales the heart's layer and the sinking scales the
 * `span`, both about points that are the same in the two halves, so the mark stays whole across the
 * seam, and it is gone before the halves move. Only transforms and opacities of layers change, as
 * in the split.
 */
export const NATIVE_SPLASH_STYLE = `
${S}{display:none}
.${NATIVE_SPLASH_CLASS} ${S}{display:block;position:fixed;inset:0;z-index:2147483647;overflow:hidden;animation:ns-bail .3s linear ${BAIL_S}s forwards}
${S} i{position:absolute;top:0;bottom:0;overflow:hidden;background:${SPLASH_NAVY};will-change:transform}
${S} .ns-l{left:0;right:calc(50% - 1px)}
${S} .ns-r{left:50%;right:0}
${S} span{position:absolute;width:${SPLASH_MARK_BOX}px;height:${SPLASH_MARK_BOX}px;top:calc(50% - ${half}px + var(--ns-dy,0px));will-change:transform,opacity}
${S} .ns-l span{right:-${half - 1}px}
${S} .ns-r span{left:-${half}px}
${S} svg{position:absolute;left:0;top:0;width:${SPLASH_MARK_BOX}px;height:${SPLASH_MARK_BOX}px;fill:${SPLASH_CREAM}}
${S} .ns-h{transform-origin:${heartAt};will-change:transform}
${S} b{position:absolute;top:0;bottom:0;left:50%;width:2px;margin-left:-1px;background:${SPLASH_CREAM};transform:scaleY(0);will-change:transform,opacity}
${S}.ns-open{pointer-events:none}
${S}.ns-live .ns-h{animation:ns-beat ${SPLASH_BEAT_MS}ms ease-in-out infinite}
${S}.ns-last .ns-h{animation:ns-last ${SPLASH_LAST_BEAT_MS}ms ease-in-out ${SPLASH_LEAD_MS}ms}
${S}.ns-open span{animation:ns-press ${SPLASH_PRESS_MS}ms cubic-bezier(.4,0,.8,.6) ${pressAt}ms forwards}
${S}.ns-open b{transform:scaleY(1);opacity:0;transition:transform ${SPLASH_LINE_MS}ms ease-out ${lineAt}ms,opacity ${SPLASH_SLIDE_MS / 2}ms linear ${lineAt + SPLASH_LINE_MS}ms}
${S}.ns-open i{transition:transform ${SPLASH_SLIDE_MS}ms cubic-bezier(.65,0,.35,1) ${lineAt + SPLASH_LINE_MS}ms}
${S}.ns-open .ns-l{transform:translateX(-101%)}
${S}.ns-open .ns-r{transform:translateX(101%)}
@keyframes ns-beat{0%,${SPLASH_BEAT_PART * 100}%,to{transform:none}${SPLASH_BEAT_PART * 50}%{transform:scale(${SPLASH_BEAT_SCALE})}}
@keyframes ns-last{0%,to{transform:none}45%{transform:scale(${SPLASH_LAST_BEAT_SCALE})}}
@keyframes ns-press{55%{opacity:1}to{transform:scale(${SPLASH_PRESS_SCALE});opacity:0}}
@keyframes ns-bail{to{opacity:0;visibility:hidden}}
@media (prefers-reduced-motion:reduce){
${S}.ns-open{opacity:0;transition:opacity ${SPLASH_FADE_MS}ms linear}
${S}.ns-open b{transform:scaleY(0);transition:none}
${S}.ns-open i{transform:none;transition:none}
${S}.ns-live .ns-h,${S}.ns-last .ns-h,${S}.ns-open span{animation:none}
}
`

/**
 * Inlined in `<head>`, before the body is parsed, like `MEMBER_HINT_SCRIPT`.
 *
 * In the app: Android's WebView has `CompassAppWebView` in its user agent (`MainActivity`), and
 * Capacitor puts `window.Capacitor` in the page before any script on both platforms. Only at the
 * first page of the session: sessionStorage starts empty with each WebView.
 *
 * The system's launch screen centres the mark on the screen. Where the WebView does not cover the
 * whole screen (Android before 15, once the status bar has its own band), Android says by how much
 * the two centres differ, now and whenever the WebView is resized.
 */
export const NATIVE_SPLASH_HEAD_SCRIPT = `try{(function(){var d=document.documentElement,c=window.Capacitor;if(!(/CompassAppWebView/.test(navigator.userAgent)||c&&c.isNativePlatform&&c.isNativePlatform())||sessionStorage.getItem('${NATIVE_SPLASH_KEY}'))return;sessionStorage.setItem('${NATIVE_SPLASH_KEY}','1');d.classList.add('${NATIVE_SPLASH_CLASS}');var u=function(){try{var b=window.AndroidBridge;if(b&&b.splashOffsetY&&d.classList.contains('${NATIVE_SPLASH_CLASS}'))d.style.setProperty('--ns-dy',b.splashOffsetY()+'px')}catch(e){}};u();addEventListener('resize',u);window.__nsOffset=u})()}catch(e){}`

/**
 * Inlined right after the overlay. Tells Android the overlay is drawn, two frames on, so it can take
 * its own launch screen away. The offset is read once more first: the page can start before the
 * WebView has been laid out, when Android has no offset to give yet. The timer is for a WebView that draws no frame while the launch screen
 * holds it back (Android before 12).
 */
export const NATIVE_SPLASH_PAINTED_SCRIPT = `(function(){if(!document.documentElement.classList.contains('${NATIVE_SPLASH_CLASS}'))return;var s=0,f=function(){if(s)return;s=1;try{window.__nsOffset();window.AndroidBridge.splashPainted()}catch(e){}};requestAnimationFrame(function(){requestAnimationFrame(f)});setTimeout(f,300)})()`

type Cancel = () => void

/**
 * Decides when the overlay opens. Free of the DOM, so it can be tested: the page, the clock and the
 * frames are handed in.
 */
export function createSplashGate(deps: {
  /** Milliseconds since the page started. */
  elapsedMs: () => number
  schedule: (fn: () => void, ms: number) => Cancel
  /** Calls `fn` once the page has drawn two more frames. */
  afterFrames: (fn: () => void) => Cancel
  open: () => void
}) {
  // Held from the start by the app itself, until its first render has had the chance to add holds.
  const holds = new Set<string>(['boot'])
  let opened = false
  let cancelSettle: Cancel | undefined

  const open = () => {
    if (opened) return
    opened = true
    cancelSettle?.()
    cancelLimit()
    deps.open()
  }

  // Two frames with no hold, and not the instant the last one goes: a hold released in one effect
  // is often followed by another added in the next (Firebase answers, then the home page waits for
  // the member's spaces), and the page under the overlay has to be drawn before it is shown.
  const check = () => {
    cancelSettle?.()
    cancelSettle = undefined
    if (opened || holds.size > 0) return
    cancelSettle = deps.afterFrames(() => {
      cancelSettle = undefined
      if (holds.size === 0) open()
    })
  }

  const cancelLimit = deps.schedule(open, Math.max(0, MAX_SPLASH_MS - deps.elapsedMs()))

  return {
    hold(key: string) {
      if (opened) return
      holds.add(key)
      check()
    },
    release(key: string) {
      if (!holds.delete(key)) return
      check()
    },
    isOpen: () => opened,
  }
}

/** Whether the overlay is in the page: shown, or opening. False on the server and on the website. */
export function isNativeSplashUp() {
  return (
    typeof document !== 'undefined' &&
    document.documentElement.classList.contains(NATIVE_SPLASH_CLASS)
  )
}

// Whether the overlay still covers the top corners of the screen, where the status bar's clock and
// icons are: until the halves are most of the way out.
let covering = isNativeSplashUp()
const partingListeners: (() => void)[] = []

/**
 * Whether the screen is still the launch screen's navy from edge to edge. The status bar keeps that
 * colour until it is not (`updateStatusBar`).
 */
export function isNativeSplashCovering() {
  return covering
}

/** `fn` runs when the halves have parted far enough to uncover the corners of the screen. */
export function onNativeSplashParting(fn: () => void) {
  partingListeners.push(fn)
}

function tellNative(event: 'opened') {
  try {
    const w = window as any
    if (w.AndroidBridge?.splashOpened) w.AndroidBridge.splashOpened()
    else w.webkit?.messageHandlers?.nativeSplash?.postMessage(event)
  } catch {
    // An app built before the overlay: it has nothing to be told.
  }
}

function openOverlay() {
  const el = document.getElementById(NATIVE_SPLASH_ID)
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  const parting = () => {
    covering = false
    partingListeners.forEach((fn) => fn())
  }
  const done = () => {
    el?.remove()
    document.documentElement.classList.remove(NATIVE_SPLASH_CLASS)
    document.documentElement.style.removeProperty('--ns-dy')
    tellNative('opened')
  }

  if (!el) {
    parting()
    done()
    return
  }
  const start = () => {
    // The mark shrinks away with a beat. Where the heart is at rest, or was never set beating, a
    // last beat starts now; a beat under way is left to finish.
    const beat = el.querySelector('.ns-h')?.getAnimations?.()[0]
    if (!reduced && (!beat || heartIsAtRest(Number(beat.currentTime) || 0)))
      el.classList.add('ns-last')
    el.classList.add('ns-open')
    const slideAt = lineAt + SPLASH_LINE_MS
    // The halves leave the middle first and the corners last, and the status bar's icons are in the
    // corners: they change to the page's colours when the halves are 70% of the way out.
    setTimeout(parting, reduced ? 0 : slideAt + SPLASH_SLIDE_MS * 0.7)
    // A little past the end of the transition, so its last frame is drawn before the element goes.
    setTimeout(done, (reduced ? SPLASH_FADE_MS : slideAt + SPLASH_SLIDE_MS) + 40)
  }
  // The page's first content is drawn at about this moment, and a phone's WebView shows nothing
  // new while it does: the mark would have shrunk away before a frame of it reached the screen.
  if (reduced) start()
  else
    whenFramesAreSteady({
      frame: (fn) => requestAnimationFrame(fn),
      now: () => performance.now(),
      run: start,
    })
}

/** The opening starts once this many frames in a row have come on time. */
export const SPLASH_STEADY_FRAMES = 3
/** A frame is on time when it comes no later than this after the one before: two frames at 60 Hz. */
export const SPLASH_STEADY_FRAME_MS = 34
/** And it starts after this long whatever the frames do. */
export const SPLASH_STEADY_LIMIT_MS = 700

/**
 * Runs `run` once the page draws its frames on time again, or after `SPLASH_STEADY_LIMIT_MS`. An
 * animation started while the page is busy drawing its content is counted from then but shown
 * from when the page is free, with its beginning lost.
 */
export function whenFramesAreSteady(opts: {
  frame: (fn: () => void) => void
  now: () => number
  run: () => void
}) {
  const {frame, now, run} = opts
  const began = now()
  let last = began
  let steady = 0
  const tick = () => {
    const at = now()
    steady = at - last <= SPLASH_STEADY_FRAME_MS ? steady + 1 : 0
    last = at
    if (steady >= SPLASH_STEADY_FRAMES || at - began >= SPLASH_STEADY_LIMIT_MS) run()
    else frame(tick)
  }
  frame(tick)
}

const afterTwoFrames = (fn: () => void): Cancel => {
  let id = requestAnimationFrame(() => {
    id = requestAnimationFrame(fn)
  })
  return () => cancelAnimationFrame(id)
}

// Made when this module loads, which is with the app's first script: the limit counts from then on,
// less the time the page had already been there.
const gate = isNativeSplashUp()
  ? createSplashGate({
      elapsedMs: () => performance.now(),
      schedule: (fn, ms) => {
        const id = setTimeout(fn, ms)
        return () => clearTimeout(id)
      },
      afterFrames: afterTwoFrames,
      open: openOverlay,
    })
  : undefined

// The heart starts to beat. Not from the style alone: the app's code is read and run first, and
// the phone showed nothing of the first second of a motion that began with the page.
if (gate && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  whenFramesAreSteady({
    frame: (fn) => requestAnimationFrame(fn),
    now: () => performance.now(),
    run: () => document.getElementById(NATIVE_SPLASH_ID)?.classList.add('ns-live'),
  })

/** Keeps the overlay closed for as long as `key` is held. Does nothing where there is no overlay. */
export function holdNativeSplash(key: string) {
  gate?.hold(key)
}

export function releaseNativeSplash(key: string) {
  gate?.release(key)
}
