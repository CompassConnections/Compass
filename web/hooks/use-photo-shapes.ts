import {debug} from 'common/logger'
import {getImageProps} from 'next/image'
import {useEffect, useState} from 'react'
import {isVideo} from 'web/lib/firebase/storage'
import {fallbackImageUrl} from 'web/lib/webview-image-fallback'

/**
 * The shape (width / height) of each of a set of photos, read before any of them is laid out.
 *
 * Photo dimensions are not stored with the profile (`photo_urls` is a list of strings), and laying
 * the photos out as each one finished loading made tiles jump and reshuffle under the reader. So each
 * shape is read up front from a tiny copy of the photo (or a video's metadata), and the layout waits
 * for the whole set at once: `ready` turns true when every shape is in, or after `PROBE_TIMEOUT_MS`,
 * whichever comes first, so a slow or broken photo never holds the page. A shape that arrives after
 * that is kept for next time but does not move anything already placed.
 *
 * `aspects` fills in as results arrive, before `ready`, for a caller that can use one shape on its own
 * (the first hero photo, whose place never changes).
 *
 * Shapes are cached in memory for the session, so a profile opened a second time lays out at once.
 */
export function usePhotoShapes(urls: string[]) {
  const key = urls.join('\n')
  const [state, setState] = useState(() => ({key, ...fromCache(urls)}))

  useEffect(() => {
    const cached = fromCache(urls)
    setState({key, ...cached})
    if (cached.ready) return

    let done = false
    const finish = () => {
      if (done) return
      done = true
      clearTimeout(timer)
      setState((prev) => ({key, aspects: prev.key === key ? prev.aspects : {}, ready: true}))
    }
    const timer = setTimeout(() => {
      debug('Photo shapes: timed out, laying out with the fallback shape for the rest')
      finish()
    }, PROBE_TIMEOUT_MS)

    Promise.all(
      urls.map((url) =>
        probeShape(url).then((aspect) => {
          if (done || !aspect) return
          setState((prev) =>
            prev.key === key ? {...prev, aspects: {...prev.aspects, [url]: aspect}} : prev,
          )
        }),
      ),
    ).then(finish)

    return () => {
      done = true
      clearTimeout(timer)
    }
    // `key` stands for `urls`: a new array with the same photos is the same set.
  }, [key])

  // For the one render between a new set arriving and the effect above resetting for it.
  const current = state.key === key
  return {
    /** Raw shapes by url, width / height. Missing until read, and for any that failed. */
    // The ones known already are given at once: the first photo stood at the fallback shape for a
    // frame when the others were added to it.
    aspects: current ? state.aspects : fromCache(urls).aspects,
    ready: current && state.ready,
  }
}

/** Long enough for a tiny image on a slow connection, short enough not to feel like a wait. */
const PROBE_TIMEOUT_MS = 2000
/**
 * Width asked of the image optimiser for the probe. It serves the 2x step of this (96px), a few kB,
 * which reads a shape to well within the rounding the layout does anyway.
 */
const PROBE_WIDTH_PX = 48

const shapeCache = new Map<string, number>()
const pendingProbes = new Map<string, Promise<number | null>>()

/** A shape already read from a picture on screen, so that it is not read again. */
export function rememberPhotoShape(url: string, aspect: number) {
  shapeCache.set(url, aspect)
}

function fromCache(urls: string[]) {
  const aspects: Record<string, number> = {}
  for (const url of urls) {
    const aspect = shapeCache.get(url)
    if (aspect) aspects[url] = aspect
  }
  return {aspects, ready: urls.every((url) => shapeCache.has(url))}
}

/** One probe per url however many callers ask, resolved from the cache once known. */
function probeShape(url: string): Promise<number | null> {
  const cached = shapeCache.get(url)
  if (cached) return Promise.resolve(cached)
  let pending = pendingProbes.get(url)
  if (!pending) {
    pending = (isVideo(url) ? probeVideo(url) : probeImage(url)).then((aspect) => {
      // A failure is not cached: it may have been the network, and the next visit can try again.
      if (aspect) shapeCache.set(url, aspect)
      pendingProbes.delete(url)
      return aspect
    })
    pendingProbes.set(url, pending)
  }
  return pending
}

/**
 * Through the same loader `next/image` uses, so the probe is a small copy wherever one exists: the
 * optimiser on Vercel, the deployed one from the app build (`lib/webview-image-loader.ts`). Locally
 * images are unoptimised and this is the original, which the tile then reuses from the cache.
 */
function probeImage(url: string): Promise<number | null> {
  let src = url
  try {
    src = getImageProps({src: url, alt: '', width: PROBE_WIDTH_PX, height: PROBE_WIDTH_PX}).props
      .src
  } catch (e) {
    // The default loader throws in development for a host missing from `remotePatterns`; the tile
    // itself will fail the same way, so the original is as good a guess as any.
    debug('Photo shapes: no loader URL for', url, e)
  }
  return new Promise((resolve) => {
    const img = new window.Image()
    img.decoding = 'async'
    img.onload = () => resolve(img.naturalHeight ? img.naturalWidth / img.naturalHeight : null)
    img.onerror = () => {
      // This picture is never on the page, where the app's own fallback would see it fail.
      const fallback = fallbackImageUrl(src)
      if (!fallback) return resolve(null)
      img.onerror = () => resolve(null)
      img.src = fallback
    }
    img.src = src
  })
}

function probeVideo(url: string): Promise<number | null> {
  return new Promise((resolve) => {
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.muted = true
    const settle = (aspect: number | null) => {
      video.onloadedmetadata = null
      video.onerror = null
      // Stops the download past the metadata.
      video.removeAttribute('src')
      video.load()
      resolve(aspect)
    }
    video.onloadedmetadata = () =>
      settle(video.videoHeight ? video.videoWidth / video.videoHeight : null)
    video.onerror = () => settle(null)
    video.src = url
  })
}
