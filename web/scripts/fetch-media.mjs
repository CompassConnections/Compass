/**
 * Downloads the home-page hero clips into public/videos/ at build time.
 *
 * The videos are ~1.8 MB each and are not committed (see the root .gitignore). They live in
 * Cloudflare R2, but they are pulled in during the build rather than served from R2 at runtime:
 *
 *  - Delivery stays same-origin on Vercel's CDN, so the hero costs no extra DNS lookup or TLS
 *    handshake, and there is no third-party dependency in the request path for a visitor.
 *  - R2 is hit roughly once per deploy instead of once per visitor, so the r2.dev public URL is
 *    fine here — its rate limit only matters for per-visitor serving.
 *  - No R2 custom domain is required, which matters because that needs the domain to be a zone in
 *    the same Cloudflare account, and compassmeet.com is on Vercel DNS.
 *
 * Any failure to obtain the assets fails the build. None of them are committed, so a "successful"
 * build without them ships a home page whose hero is an empty frame — louder is better.
 *
 * Configure `MEDIA_SOURCE_BASE_URL` in the Vercel project (and locally if you want it) to the
 * bucket's public base URL — e.g. https://pub-<hash>.r2.dev. Not NEXT_PUBLIC_: this is read by the
 * build, never by the browser.
 *
 * Upload new renders with `npm run upload:media` from media-creator/.
 *
 * Note (2026-11-29): no hero clip is fetched any more; what is fetched is the list in ASSETS below.
 * The app build (scripts/build_web_view.sh) also prunes its export with ASSETS:
 * scripts/prune-webview-media.mjs removes from out/ every file in the media store's folders that
 * the app does not need, so a web-only asset or a retired file left in public/ by an earlier build
 * never reaches the app packages. When an asset is retired, just delete its line here.
 */

import {createWriteStream} from 'node:fs'
import {mkdir, readFile, stat} from 'node:fs/promises'
import {dirname, join} from 'node:path'
import {Readable} from 'node:stream'
import {pipeline} from 'node:stream/promises'
import {fileURLToPath, pathToFileURL} from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const PUBLIC_DIR = join(HERE, '../public')

/**
 * Bucket key -> path under public/. The posters live here too: because the build copies everything
 * into public/, they are still served same-origin off Vercel's CDN, so keeping them in R2 costs the
 * LCP nothing and keeps another ~270 KB of binaries out of git.
 */
export const ASSETS = [
  // The hero's search clip, the about page's alert clip and the vote screenshot are gone with the
  // home and about redesign (docs/ui-redesign-plan.md, phase 6): both pages now draw those things
  // from the real components. The portraits of the made-up people in the home page's example
  // (STORY_PORTRAITS_READY in web/components/home/how-it-goes-story.ts). Nora's profile in step 2
  // shows all three of hers.
  {key: 'images/home/nora-1.jpg', dest: 'images/home/nora-1.jpg'},
  {key: 'images/home/nora-2.jpg', dest: 'images/home/nora-2.jpg'},
  {key: 'images/home/nora-3.jpg', dest: 'images/home/nora-3.jpg'},
  {key: 'images/home/ines-1.jpg', dest: 'images/home/ines-1.jpg'},
  {key: 'images/home/maud-1.jpg', dest: 'images/home/maud-1.jpg'},
  // Martin's portrait on the About page (FOUNDER_PHOTO in web/components/about/about-founder.tsx).
  // Not web-only: the About page is in the apps too, so it is bundled.
  {key: 'images/about/martin-braquet.jpg', dest: 'images/about/martin-braquet.jpg'},
  // The default social preview card (see OG_CARD in common/hosting/constants.ts). The filename is
  // versioned because WhatsApp and X cache a preview by URL and never revalidate it — a redesign
  // ships as -v2 on both sides, it never overwrites -v1.
  // Note (2026-11-29): the default is now og-card-v2.jpg (below). This v1 line stays on purpose:
  // links already shared point at og-card-v1.jpg, and platforms that refetch a preview still find it.
  {key: 'images/og-card-v1.jpg', dest: 'images/og-card-v1.jpg'},
  // The redesign (navy and gold on light grey): the default card, and one per space for /vegan and /impact
  // (OG_CARD and OG_SPACE_CARDS in common/hosting/constants.ts). Upload them before merging the
  // change that lists them: a file listed here and missing from the bucket fails the build.
  {key: 'images/og-card-v2.jpg', dest: 'images/og-card-v2.jpg'},
  {key: 'images/og-card-vegan-v1.jpg', dest: 'images/og-card-vegan-v1.jpg'},
  {key: 'images/og-card-impact-v1.jpg', dest: 'images/og-card-impact-v1.jpg'},
  // The Impact card with the page's current headline, "who take doing good seriously" (2026-12-07).
  // OG_SPACE_CARDS.impact points at this one; the v1 line above stays for links already shared.
  {key: 'images/og-card-impact-v2.jpg', dest: 'images/og-card-impact-v2.jpg'},
  // The Covid-conscious space's card, for /covid-conscious (OG_SPACE_CARDS, 2026-12-10).
  {key: 'images/og-card-covid-conscious-v1.jpg', dest: 'images/og-card-covid-conscious-v1.jpg'},
  // All four cards with the new line under the headline ("Profiles a page long", "no paywall"),
  // 2026-12-12. OG_CARD and OG_SPACE_CARDS point at these; every line above stays for links already
  // shared. As above: upload them before merging, a file missing from the bucket fails the build.
  {key: 'images/og-card-v3.jpg', dest: 'images/og-card-v3.jpg'},
  {key: 'images/og-card-vegan-v2.jpg', dest: 'images/og-card-vegan-v2.jpg'},
  {key: 'images/og-card-impact-v3.jpg', dest: 'images/og-card-impact-v3.jpg'},
  {key: 'images/og-card-covid-conscious-v2.jpg', dest: 'images/og-card-covid-conscious-v2.jpg'},
  // The default card with the home headline of 2026-12-24 ("where nobody profits while you look").
  // OG_CARD points at it; og-card-v3.jpg above stays for links already shared. Same rule: upload
  // it before merging.
  {key: 'images/og-card-v4.jpg', dest: 'images/og-card-v4.jpg'},
  // Martin's share-or-donate ask (docs/share-prompt.md). ~50 MB, so web-only: the apps stream it from
  // the deployed site rather than carrying it in the bundle. Upload to R2 before enabling this line.
  {key: 'videos/share-ask-v1.mp4', dest: 'videos/share-ask-v1.mp4', webOnly: true},
  // Its poster (first frame), which *is* bundled: ~190 KB, and the app web views draw nothing — iOS a
  // blank box, Android a grey placeholder — until a poster or the video's own data arrives.
  {key: 'images/share-ask-poster-v1.jpg', dest: 'images/share-ask-poster-v1.jpg'},
]

/**
 * The folders under public/ the assets above are written to. scripts/prune-webview-media.mjs treats
 * them as the media store's: in each (not its subfolders), an app build keeps only what ASSETS lists
 * for the app and what git tracks. Kept here rather than derived from ASSETS so a folder stays pruned
 * after its last asset is retired; the prune script fails if an asset sits outside these.
 */
// images/about holds the founder's portrait on the About page.
export const MEDIA_DIRS = ['images', 'images/about', 'images/home', 'videos']

/**
 * The native build (`scripts/build_web_view.sh`, NEXT_PUBLIC_WEBVIEW=1) skips web-only assets: they
 * are served from the deployed site to every platform, and pulling them here would only put them in
 * the app packages.
 */
const WEBVIEW_BUILD = process.env.NEXT_PUBLIC_WEBVIEW === '1'
const NEEDED = ASSETS.filter((a) => !(WEBVIEW_BUILD && a.webOnly))
// Note (2026-11-29): skipping them here keeps a fresh checkout clean, but not a machine where an
// earlier web build already downloaded them into public/: the export copies public/ into out/ as it
// is. scripts/prune-webview-media.mjs removes them from out/ after the app build.

/**
 * On Vercel this comes from the project env. Locally it does not: this script runs in its own
 * process before `next build`, so Next's own .env loading has not happened yet. Read the two .env
 * files directly — just this one key, to avoid pulling unrelated secrets into the build process.
 */
async function resolveBase() {
  if (process.env.MEDIA_SOURCE_BASE_URL) return process.env.MEDIA_SOURCE_BASE_URL
  for (const envPath of [join(HERE, '../.env'), join(HERE, '../../.env')]) {
    try {
      const match = (await readFile(envPath, 'utf8')).match(/^MEDIA_SOURCE_BASE_URL=(.+)$/m)
      if (match) return match[1].trim().replace(/^["']|["']$/g, '')
    } catch {
      // no .env there; try the next one
    }
  }
  return ''
}

const exists = async (p) => {
  try {
    return (await stat(p)).size > 0
  } catch {
    return false
  }
}

/**
 * r2.dev occasionally drops a connection mid-body, which undici reports as a bare
 * "TypeError: terminated". That is transient, so retry it; an HTTP error status is not, so it fails
 * on the first attempt. The timeout covers a stalled stream, which would otherwise hang the build
 * until Vercel kills it with no message at all.
 */
const ATTEMPTS = 3
const TIMEOUT_MS = 5 * 60_000

class HttpError extends Error {}

async function downloadOnce(url, target) {
  const res = await fetch(url, {signal: AbortSignal.timeout(TIMEOUT_MS)})
  if (!res.ok || !res.body) {
    throw new HttpError(`${res.status} ${res.statusText}`)
  }
  await pipeline(Readable.fromWeb(res.body), createWriteStream(target))
}

async function download({key, dest}, base) {
  const url = `${base}/${key}`
  const target = join(PUBLIC_DIR, dest)
  await mkdir(dirname(target), {recursive: true})

  for (let attempt = 1; ; attempt++) {
    try {
      await downloadOnce(url, target)
      break
    } catch (err) {
      // undici puts the useful part (e.g. "other side closed") in `cause`
      const reason = err.cause ? `${err.message} (${err.cause.message ?? err.cause})` : err.message
      if (err instanceof HttpError || attempt === ATTEMPTS) {
        throw new Error(`${reason} for ${url} (attempt ${attempt}/${ATTEMPTS})`)
      }
      console.warn(`[media] ${dest}: ${reason}; retrying (${attempt}/${ATTEMPTS})`)
      await new Promise((r) => setTimeout(r, 2000 * attempt))
    }
  }
  const {size} = await stat(target)
  console.log(`[media] ${dest} (${(size / 1024).toFixed(0)} KB)`)
}

async function main() {
  const base = (await resolveBase()).replace(/\/$/, '')

  if (!base) {
    // No source configured: only acceptable if a local render already put the files in place.
    const present = await Promise.all(NEEDED.map((a) => exists(join(PUBLIC_DIR, a.dest))))
    if (present.every(Boolean)) {
      console.log('[media] MEDIA_SOURCE_BASE_URL unset; using the local files already in public/')
      return
    }
    const missing = NEEDED.filter((_, i) => !present[i]).map((a) => a.dest)
    throw new Error(
      `MEDIA_SOURCE_BASE_URL is unset and these are missing from public/:\n` +
        missing.map((m) => `  - ${m}`).join('\n') +
        `\nNothing about the home-page hero is committed, so this build would ship an empty frame. ` +
        `Set MEDIA_SOURCE_BASE_URL to the bucket's public base URL (it is not a secret), or render ` +
        `locally with media-creator.`,
    )
  }

  // Configured but unreachable is a real misconfiguration, and shipping a hero that 404s is worse
  // than failing the deploy.
  for (const asset of NEEDED) await download(asset, base)
}

// Only when run as a script: scripts/prune-webview-media.mjs imports ASSETS from this file.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(`[media] ${err.message}`)
    process.exit(1)
  })
}
