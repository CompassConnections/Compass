/**
 * Downloads any showcase portrait that is missing from `web/public/images/showcase`.
 *
 * The portraits are gitignored (`*.jpg`), so a fresh clone has none and every persona wears the
 * default avatar. The canonical copies live in the CompassConnections/assets repo; this pulls the
 * ones that are not on disk yet and leaves existing files alone, so a portrait regenerated locally
 * with `scripts/generate-showcase-portraits.ts` is never overwritten.
 *
 * No network call at all when nothing is missing. Never fatal: offline, or with a file absent from
 * the assets repo, it warns and the persona falls back to the default avatar, as before.
 *
 * Runs before `yarn dev` / `yarn dev:isolated` start, and at the top of the seed, which only records
 * a photo URL for a file that exists.
 *
 *   npx tsx tests/e2e/utils/fetch-showcase-portraits.ts
 */

import {existsSync, mkdirSync, renameSync, writeFileSync} from 'fs'
import {join} from 'path'

import {SHOWCASE_PROFILES, SHOWCASE_VIEWER} from './showcase-profiles'

const PHOTO_DIR = join(__dirname, '../../../web/public/images/showcase')
const ASSETS_BASE =
  'https://raw.githubusercontent.com/CompassConnections/assets/main/assets/images/showcase'

/** Every `<slug>-<n>.jpg` the personas expect, per their `photoCount`. */
function expectedFiles() {
  return [SHOWCASE_VIEWER, ...SHOWCASE_PROFILES].flatMap((p) =>
    Array.from({length: p.photoCount}, (_, i) => `${p.slug}-${i + 1}.jpg`),
  )
}

async function download(file: string) {
  const res = await fetch(`${ASSETS_BASE}/${file}`, {signal: AbortSignal.timeout(20_000)})
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const bytes = Buffer.from(await res.arrayBuffer())
  // Write then rename, so an interrupted download never leaves a truncated file that later runs
  // would take for a real portrait.
  const dest = join(PHOTO_DIR, file)
  writeFileSync(dest + '.part', bytes)
  renameSync(dest + '.part', dest)
}

/** Returns how many portraits were downloaded. */
export async function fetchMissingShowcasePortraits() {
  const missing = expectedFiles().filter((f) => !existsSync(join(PHOTO_DIR, f)))
  if (!missing.length) return 0

  mkdirSync(PHOTO_DIR, {recursive: true})
  console.log(`[showcase] downloading ${missing.length} missing portraits from the assets repo`)
  const results = await Promise.allSettled(missing.map(download))

  let fetched = 0
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') fetched++
    else
      console.warn(`[showcase] could not download ${missing[i]}: ${r.reason?.message ?? r.reason}`)
  })
  console.log(`[showcase] ${fetched}/${missing.length} portraits downloaded`)
  return fetched
}

if (require.main === module) {
  fetchMissingShowcasePortraits()
    .catch((err) => console.warn('[showcase] portrait download failed:', err))
    .finally(() => process.exit(0))
}
