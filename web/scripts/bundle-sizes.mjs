/**
 * Prints, as JSON, how much JavaScript each page loads on its first load, read from the last
 * `next build` (`.next/build-manifest.json`). Used by the weekly bundle-size check
 * (`.claude/skills/bundle-size/SKILL.md`), which compares one week's output with the next.
 *
 * A page's first load is what `_app` loads on every page plus the page's own chunks, so each route
 * is reported as `shared` + `own`. Sizes are in bytes, raw and gzipped: gzip is what travels over
 * the network on the web, raw is closer to what the phone parses in the store apps, which ship the
 * same code inside the app.
 *
 * Reads only. Run it from anywhere, after a build:
 *
 *   node web/scripts/bundle-sizes.mjs > sizes.json
 */
import {execSync} from 'child_process'
import {existsSync, readFileSync, statSync} from 'fs'
import path from 'path'
import {fileURLToPath} from 'url'
import {gzipSync} from 'zlib'

const webDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const nextDir = path.join(webDir, '.next')
const manifestPath = path.join(nextDir, 'build-manifest.json')

if (!existsSync(manifestPath)) {
  console.error(`No build found at ${manifestPath}. Run the web build first.`)
  process.exit(1)
}

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
const pages = manifest.pages ?? {}

// Each chunk is read and gzipped once, however many routes load it.
const sizeCache = new Map()
function sizeOf(file) {
  if (!sizeCache.has(file)) {
    const content = readFileSync(path.join(nextDir, file))
    sizeCache.set(file, {raw: content.length, gzip: gzipSync(content).length})
  }
  return sizeCache.get(file)
}

function total(files) {
  let raw = 0
  let gzip = 0
  for (const file of files) {
    const size = sizeOf(file)
    raw += size.raw
    gzip += size.gzip
  }
  return {raw, gzip, files: files.length}
}

const isJs = (file) => file.endsWith('.js')
const sharedFiles = [...new Set((pages['/_app'] ?? []).filter(isJs))]
const sharedSet = new Set(sharedFiles)
const shared = total(sharedFiles)

const routes = {}
for (const route of Object.keys(pages).sort()) {
  if (route === '/_app') continue
  const ownFiles = [...new Set(pages[route].filter(isJs))].filter((file) => !sharedSet.has(file))
  const own = total(ownFiles)
  routes[route] = {
    firstLoad: {raw: shared.raw + own.raw, gzip: shared.gzip + own.gzip},
    own,
  }
}

function git(args) {
  try {
    return execSync(`git ${args}`, {cwd: webDir, encoding: 'utf8'}).trim()
  } catch {
    return undefined
  }
}

console.log(
  JSON.stringify(
    {
      commit: git('rev-parse HEAD'),
      builtAt: statSync(manifestPath).mtime.toISOString(),
      shared,
      routes,
    },
    null,
    2,
  ),
)
