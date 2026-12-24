import {DEPLOYED_WEB_URL} from 'common/envs/constants'
import {isOwnImageUrl} from 'common/util/image-url'

/**
 * What the app shows when the deployed image optimiser does not answer with a picture.
 *
 * The app asks the website to resize its photos (`webview-image-loader.ts`), so whatever stops the
 * website stops every photo in the installed app with it. On 2026-12-24 Vercel's firewall put a
 * browser check in front of the whole site: a page passes it, an `<img>` cannot, and the photos went
 * blank while the files themselves were fine. The original is bigger, but it is there.
 */
const OPTIMIZER_PREFIX = `${DEPLOYED_WEB_URL}/_next/image?`

/**
 * What to load in place of an optimised address that failed, or undefined when there is nothing
 * safe to try: `src` is not an optimised address (the fallback itself has failed), or its original
 * is not ours. The optimiser stands between a member and whoever hosts a picture; asking a foreign
 * host directly would show it the viewer's IP address (see `isOwnImageUrl`).
 */
export function fallbackImageUrl(src: string): string | undefined {
  if (!src.startsWith(OPTIMIZER_PREFIX)) return undefined
  const original = new URLSearchParams(src.slice(OPTIMIZER_PREFIX.length)).get('url')
  if (!original) return undefined
  if (isOwnImageUrl(original)) return original
  if (original.startsWith('https://ui-avatars.com/api/?'))
    return initialImage(new URL(original).searchParams.get('name') ?? '')
  return undefined
}

/** The initial of a member without a photo, in the colours ui-avatars.com gives it. */
function initialImage(name: string) {
  const initial = [...name.toUpperCase()][0] ?? ''
  const escaped = initial.replace(/[<>&]/g, (c) => `&#${c.charCodeAt(0)};`)
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">' +
    '<rect width="64" height="64" fill="#ddd"/>' +
    '<text x="32" y="32" dy=".35em" text-anchor="middle" font-family="sans-serif" font-size="28" fill="#222">' +
    `${escaped}</text></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

/** Swaps in the fallback. False when there is none, and the failure stands. */
function applyFallback(target: EventTarget | null): boolean {
  if (target instanceof HTMLImageElement) {
    const fallback = fallbackImageUrl(target.currentSrc || target.src)
    if (!fallback) return false
    // The `srcset` wins over `src`, and every address in it is the optimiser's.
    target.removeAttribute('srcset')
    target.src = fallback
    return true
  }
  // The faces of the constellation.
  if (target instanceof SVGImageElement) {
    const fallback = fallbackImageUrl(target.href.baseVal)
    if (!fallback) return false
    target.setAttribute('href', fallback)
    return true
  }
  return false
}

/**
 * Puts the fallback under every picture on the page, whichever component drew it. `error` does not
 * bubble but is seen on its way down, before the picture's own `onError`: that one is told only when
 * the fallback has failed too, so an avatar does not give a photo up for its initial too early.
 */
export function installImageFallback() {
  window.addEventListener(
    'error',
    (event) => {
      if (applyFallback(event.target)) event.stopImmediatePropagation()
    },
    true,
  )
  // Those that failed before this ran.
  for (const img of Array.from(document.images))
    if (img.complete && !img.naturalWidth) applyFallback(img)
}
