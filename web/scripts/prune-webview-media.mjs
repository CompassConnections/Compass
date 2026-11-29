/**
 * Removes from the app build's export (out/) the media the app does not need, before `cap sync`
 * copies out/ into the Android and iOS projects. Run by scripts/build_web_view.sh after `yarn build`.
 *
 * Why after the build: the static export deletes out/ and copies public/ into it as it is. Media the
 * web build downloads into public/ (web/scripts/fetch-media.mjs) stays there, untracked, until
 * someone removes it, so a machine that once ran a web build carries web-only assets (the share
 * video) and files the code no longer uses into every app build it makes. A clean CI checkout does
 * not; this makes a local app build match it.
 *
 * The rule, in each folder of MEDIA_DIRS (fetch-media.mjs), not its subfolders. A file in out/ is
 * kept when:
 *   - ASSETS lists it and it is not `webOnly` (the app needs it), or
 *   - git tracks it under web/public (a committed image, such as a logo).
 * Anything else there is removed: it is a media-store file the app does not need, or a local
 * leftover no clean build would have. Subfolders the media store does not own (images/about,
 * images/showcase, ...) are never touched.
 *
 * Without git (no git binary, or not a checkout), tracked files cannot be told from leftovers, so
 * only the `webOnly` entries of ASSETS are removed, with a warning.
 *
 * Only ever deletes inside out/. public/ is left as it is.
 *
 *   node scripts/prune-webview-media.mjs           # prunes web/out
 *   node scripts/prune-webview-media.mjs <outDir>  # prunes another export, e.g. a copy to test on
 */
import {execFileSync} from 'node:child_process'
import {readdir, rm} from 'node:fs/promises'
import {dirname, join, posix, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

import {ASSETS, MEDIA_DIRS} from './fetch-media.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const PUBLIC_DIR = join(HERE, '../public')

/** Paths under public/ that git tracks, or null when git cannot say. */
function trackedFiles() {
  try {
    const out = execFileSync('git', ['ls-files', '-z', '--', ...MEDIA_DIRS], {
      cwd: PUBLIC_DIR,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
    return new Set(out.split('\0').filter(Boolean))
  } catch {
    return null
  }
}

async function main() {
  const outDir = resolve(process.argv[2] ?? join(HERE, '../out'))

  const outside = ASSETS.filter((a) => !MEDIA_DIRS.includes(posix.dirname(a.dest)))
  if (outside.length) {
    throw new Error(
      `ASSETS writes outside MEDIA_DIRS (fetch-media.mjs), add the folder there: ` +
        outside.map((a) => a.dest).join(', '),
    )
  }

  const needed = new Set(ASSETS.filter((a) => !a.webOnly).map((a) => a.dest))
  const webOnly = new Set(ASSETS.filter((a) => a.webOnly).map((a) => a.dest))
  const tracked = trackedFiles()
  if (!tracked) {
    console.warn('[prune-media] git unavailable: removing only the web-only assets of ASSETS')
  }

  let removed = 0
  for (const dir of MEDIA_DIRS) {
    let entries
    try {
      entries = await readdir(join(outDir, dir), {withFileTypes: true})
    } catch {
      continue // the export has no such folder
    }
    for (const entry of entries) {
      if (!entry.isFile()) continue
      const path = posix.join(dir, entry.name)
      const keep = tracked ? needed.has(path) || tracked.has(path) : !webOnly.has(path)
      if (keep) continue
      await rm(join(outDir, path))
      console.log(`[prune-media] removed out/${path}`)
      removed++
    }
  }
  console.log(`[prune-media] ${removed} file(s) removed from ${outDir}`)
}

main().catch((err) => {
  console.error(`[prune-media] ${err.message}`)
  process.exit(1)
})
