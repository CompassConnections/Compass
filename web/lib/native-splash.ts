/**
 * The opening of the mobile app: the launch screen, kept until the app is ready, then split open.
 *
 * Android and iOS show their own launch screen first: navy, with the compass mark in cream at the
 * centre (`AppTheme.NoActionBarLaunch` and `drawable/splash_mark.xml` on Android,
 * `LaunchScreen.storyboard` on iOS). The system takes it away as soon as the app has drawn anything,
 * which was an empty WebView, then the loading mark. So the page carries a copy of that screen: an
 * overlay in the served HTML, drawn with the first paint and before any JavaScript, with the mark at
 * the same place and size. The system's screen leaves over an identical one, and nothing is seen to
 * change. When the app is ready, a line is drawn down the middle and the two halves slide apart.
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
 *   (`useNativeSplashHold`). After the limit it opens on whatever is there.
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

/** The line grows from the centre to the top and bottom. */
export const SPLASH_LINE_MS = 180
/** Then the halves slide off the screen. */
export const SPLASH_SLIDE_MS = 300
/** With reduced motion the overlay fades instead. */
export const SPLASH_FADE_MS = 200
/** The longest the overlay stays, counted from the start of the page. */
export const MAX_SPLASH_MS = 4000
/** Without JavaScript, the overlay leaves by itself after this long. */
const BAIL_S = 8

const half = SPLASH_MARK_BOX / 2
const S = `#${NATIVE_SPLASH_ID}`

/**
 * Inlined in `<head>`. `display:none` unless the class is on `<html>`.
 *
 * The overlay itself has no background: the two halves are the whole picture, and the left one runs
 * one pixel under the right one so no seam can show between them. The opening then moves and fades
 * layers that are already drawn and repaints nothing. (With a navy background on the overlay, taken
 * off as the halves parted, a slow device showed navy behind the halves until it had drawn the
 * whole layer again.) `--ns-dy` moves the mark to the centre of the screen where the WebView is not
 * the whole screen (see the script below).
 */
export const NATIVE_SPLASH_STYLE = `
${S}{display:none}
.${NATIVE_SPLASH_CLASS} ${S}{display:block;position:fixed;inset:0;z-index:2147483647;overflow:hidden;animation:ns-bail .3s linear ${BAIL_S}s forwards}
${S} i{position:absolute;top:0;bottom:0;overflow:hidden;background:${SPLASH_NAVY};will-change:transform}
${S} .ns-l{left:0;right:calc(50% - 1px)}
${S} .ns-r{left:50%;right:0}
${S} svg{position:absolute;width:${SPLASH_MARK_BOX}px;height:${SPLASH_MARK_BOX}px;top:calc(50% - ${half}px + var(--ns-dy,0px));fill:${SPLASH_CREAM}}
${S} .ns-l svg{right:-${half - 1}px}
${S} .ns-r svg{left:-${half}px}
${S} b{position:absolute;top:0;bottom:0;left:50%;width:2px;margin-left:-1px;background:${SPLASH_CREAM};transform:scaleY(0);will-change:transform,opacity}
${S}.ns-open{pointer-events:none}
${S}.ns-open b{transform:scaleY(1);opacity:0;transition:transform ${SPLASH_LINE_MS}ms ease-out,opacity ${SPLASH_SLIDE_MS / 2}ms linear ${SPLASH_LINE_MS}ms}
${S}.ns-open i{transition:transform ${SPLASH_SLIDE_MS}ms cubic-bezier(.65,0,.35,1) ${SPLASH_LINE_MS}ms}
${S}.ns-open .ns-l{transform:translateX(-101%)}
${S}.ns-open .ns-r{transform:translateX(101%)}
@keyframes ns-bail{to{opacity:0;visibility:hidden}}
@media (prefers-reduced-motion:reduce){
${S}.ns-open{opacity:0;transition:opacity ${SPLASH_FADE_MS}ms linear}
${S}.ns-open b{transform:scaleY(0);transition:none}
${S}.ns-open i{transform:none;transition:none}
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
  el.classList.add('ns-open')
  // The halves leave the middle first and the corners last, and the status bar's icons are in the
  // corners: they change to the page's colours when the halves are 70% of the way out.
  setTimeout(parting, reduced ? 0 : SPLASH_LINE_MS + SPLASH_SLIDE_MS * 0.7)
  // A little past the end of the transition, so its last frame is drawn before the element goes.
  setTimeout(done, (reduced ? SPLASH_FADE_MS : SPLASH_LINE_MS + SPLASH_SLIDE_MS) + 40)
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

/** Keeps the overlay closed for as long as `key` is held. Does nothing where there is no overlay. */
export function holdNativeSplash(key: string) {
  gate?.hold(key)
}

export function releaseNativeSplash(key: string) {
  gate?.release(key)
}
