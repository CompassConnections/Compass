#!/usr/bin/env node
// Writes the mark of the iOS launch screen: ios/App/App/Assets.xcassets/SplashMark.imageset/SplashMark.svg,
// the compass in cream on a transparent ground, in a square of 288 points.
//
// A script and not a file in git, because *.svg is ignored (the root .gitignore keeps media out of the
// repository) and the image set's PNGs were already made at build time (build_sync_ios.sh). The shapes,
// the scale and the colour are read from web/lib/native-splash.ts, which draws the same mark in the web
// page's opening screen: one source, so the launch screen and the page cannot drift apart.

import {readFileSync, writeFileSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {fileURLToPath} from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const source = readFileSync(join(root, 'web/lib/native-splash.ts'), 'utf8')

const read = (pattern, what) => {
  const match = source.match(pattern)
  if (!match) {
    console.error(`ios_splash_mark: ${what} not found in web/lib/native-splash.ts`)
    process.exit(1)
  }
  return match[1]
}

const rose = read(/SPLASH_MARK_ROSE =\s*'([^']+)'/, 'SPLASH_MARK_ROSE')
const heart = read(/SPLASH_MARK_HEART =\s*'([^']+)'/, 'SPLASH_MARK_HEART')
const cream = read(/SPLASH_CREAM = '([^']+)'/, 'SPLASH_CREAM')
const box = read(/SPLASH_MARK_BOX = (\d+)/, 'SPLASH_MARK_BOX')
const scale = read(/SPLASH_MARK_SCALE = ([\d.]+)/, 'SPLASH_MARK_SCALE')
const translate = read(/SPLASH_MARK_TRANSLATE = \[([\d., ]+)\]/, 'SPLASH_MARK_TRANSLATE')
  .split(',')
  .map((n) => n.trim())
  .join(' ')

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${box}" height="${box}" viewBox="0 0 ${box} ${box}">
  <g transform="translate(${translate}) scale(${scale})" fill="${cream}">
    <path fill-rule="evenodd" d="${rose}"/>
    <path d="${heart}"/>
  </g>
</svg>
`

const out = join(root, 'ios/App/App/Assets.xcassets/SplashMark.imageset/SplashMark.svg')
writeFileSync(out, svg)
console.log(`ios_splash_mark: wrote ${out}`)
