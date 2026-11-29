#!/usr/bin/env node
/**
 * Full-page screenshots of the signed-out pages, to check that a styling change moved nothing.
 *
 *   yarn --cwd=web ui-screenshots capture before             # against http://localhost:3000
 *   ...make the change...
 *   yarn --cwd=web ui-screenshots capture after
 *   yarn --cwd=web ui-screenshots compare before after
 *
 *   capture <name> [--base <url>] [--only about,faq]
 *   compare <a> <b> [--tolerance 16] [--min-pixels 50]
 *   conflicts [--base <url>] [--only about,faq]
 *
 * `conflicts` renders the same pages and lists every element that carries two classes for the same
 * property (`text-small text-body`, `flex hidden`). The browser silently picks whichever comes later
 * in the stylesheet, which Tailwind 4 orders alphabetically, so renaming a class can flip the result.
 * Run it after moving a component onto different tokens; merge with `cn()` (lib/util/cn.ts) to fix.
 *
 * Each page is captured in light and dark, at a desktop and a phone width. Sets are written to
 * web/.ui-screenshots/<name>/ (git-ignored).
 *
 * What it does not cover: anything behind sign-in (chat, filters, settings, profile editing). Those
 * still need a look by hand.
 *
 * Reading the result:
 *  - Capture both sets from the same server, and restart it first if dependencies changed: a dev
 *    server keeps showing a build error it cached, and its overlay lands in every shot.
 *  - Pages with live data (stats, news, members) differ a little from run to run. Capture the
 *    "before" set twice and compare those two first to see which pages are noisy.
 *  - "height differs" means layout moved. A handful of differing pixels at the same height is
 *    usually anti-aliasing or a translucent colour computed slightly differently.
 */
import {existsSync, mkdirSync, readdirSync, readFileSync} from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

import {chromium} from 'playwright'
import {extendTailwindMerge} from 'tailwind-merge'

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '.ui-screenshots')

const PAGES = [
  '/',
  '/home',
  '/vegan',
  '/impact',
  '/spaces',
  '/about',
  '/how-it-works',
  '/faq',
  '/help',
  '/signin',
  '/register',
  '/signup',
  '/stats',
  '/donate',
  '/press',
  '/social',
  '/values',
  '/financials',
  '/download',
  '/contact',
  '/news',
  '/members',
  '/vote',
  '/events',
  '/blog',
  '/compatibility',
  '/compatibility-score',
  '/constellation',
  '/referrals',
  '/leaderboard',
  '/testimonials',
  '/organization',
  '/careers',
  '/constitution',
  '/contribute',
  '/security',
  '/safety',
  '/tips-bio',
  '/privacy',
  '/terms',
  // Signed out, these three show their sign-in gate.
  '/settings',
  '/messages',
  '/notifications',
  '/this-page-does-not-exist',
]

const VIEWPORTS = {
  desktop: {width: 1280, height: 900},
  mobile: {width: 390, height: 844},
}

const SCHEMES = ['light', 'dark']

// Answers the analytics question up front so the consent card is not in every shot. Keep the name in
// sync with `CONSENT_COOKIE` in web/lib/consent.ts.
const CONSENT_COOKIE = {
  name: 'analytics-consent',
  value: 'denied',
  domain: 'localhost',
  path: '/',
  expires: -1,
  httpOnly: false,
  secure: false,
  sameSite: 'Lax',
}

// Keep in sync with lib/util/cn.ts, which this script cannot import (it is TypeScript).
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ['caption', 'small', 'body', 'lead', 'title', 'headline', 'page-title', 'display'],
      spacing: ['icon-xs', 'icon-sm', 'icon', 'icon-lg'],
      radius: ['control', 'field', 'card', 'media', 'detail'],
      shadow: ['overlay'],
      font: ['major-mono', 'figtree', 'grenze-gotisch', 'heading', 'dm-sans', 'mana'],
      ease: ['standard'],
    },
  },
})

function parseArgs(argv) {
  const positional = []
  const flags = {}
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) flags[argv[i].slice(2)] = argv[++i]
    else positional.push(argv[i])
  }
  return {positional, flags}
}

// Prefer the installed Chrome: the repo does not download Playwright's own browsers by default.
async function launch() {
  try {
    return await chromium.launch({channel: 'chrome'})
  } catch {
    return await chromium.launch()
  }
}

const fileName = (page, viewport, scheme) =>
  `${page === '/' ? 'index' : page.slice(1).replace(/\//g, '_')}.${viewport}.${scheme}.png`

async function capture(name, {base = 'http://localhost:3000', only}) {
  const outDir = path.join(ROOT, name)
  mkdirSync(outDir, {recursive: true})
  const wanted = only ? only.split(',').map((p) => (p.startsWith('/') ? p : `/${p}`)) : PAGES

  const jobs = []
  for (const scheme of SCHEMES)
    for (const viewport of Object.keys(VIEWPORTS))
      for (const page of wanted) jobs.push({scheme, viewport, page})

  const browser = await launch()
  const contexts = new Map()
  const contextFor = async (scheme, viewport) => {
    const key = `${scheme}.${viewport}`
    if (!contexts.has(key)) {
      contexts.set(
        key,
        await browser.newContext({
          viewport: VIEWPORTS[viewport],
          colorScheme: scheme,
          reducedMotion: 'reduce',
          deviceScaleFactor: 1,
          isMobile: viewport === 'mobile',
          hasTouch: viewport === 'mobile',
          storageState: {
            cookies: [{...CONSENT_COOKIE, domain: new URL(base).hostname}],
            origins: [],
          },
        }),
      )
    }
    return contexts.get(key)
  }

  let next = 0
  let failed = 0
  const worker = async () => {
    while (next < jobs.length) {
      const {scheme, viewport, page: route} = jobs[next++]
      const page = await (await contextFor(scheme, viewport)).newPage()
      const file = fileName(route, viewport, scheme)
      try {
        // Not `networkidle` as the navigation condition: pages holding a websocket never reach it.
        await page.goto(base + route, {waitUntil: 'load', timeout: 90_000})
        await page.waitForLoadState('networkidle', {timeout: 8_000}).catch(() => {})
        await page.evaluate(() => document.fonts.ready)
        // The Next.js dev indicator animates, so it differs between two captures of the same page.
        await page.addStyleTag({content: 'nextjs-portal { display: none !important; }'})
        await page.waitForTimeout(2_000)
        await page.screenshot({
          path: path.join(outDir, file),
          fullPage: true,
          animations: 'disabled',
          caret: 'hide',
        })
        process.stdout.write(`ok    ${file}\n`)
      } catch (e) {
        failed++
        process.stdout.write(`FAIL  ${file}  ${String(e).split('\n')[0]}\n`)
      }
      await page.close()
    }
  }
  await Promise.all([worker(), worker(), worker()])
  await browser.close()

  process.stdout.write(`\n${jobs.length - failed} of ${jobs.length} captured in ${outDir}\n`)
  if (failed) process.exitCode = 1
}

async function compare(a, b, {tolerance = '16', 'min-pixels': minPixels = '50'}) {
  const [dirA, dirB] = [path.join(ROOT, a), path.join(ROOT, b)]
  for (const dir of [dirA, dirB]) {
    if (!existsSync(dir)) throw new Error(`No screenshot set at ${dir}`)
  }
  const files = readdirSync(dirA).filter((f) => f.endsWith('.png'))
  const tol = Number(tolerance)
  // Fewer differing pixels than this is a blinking caret or a spinner frame, not a styling change.
  const min = Number(minPixels)

  // The pixels are compared on a canvas in the browser, which saves adding an image library.
  const browser = await launch()
  const page = await browser.newPage()
  const dataUrl = (file) => `data:image/png;base64,${readFileSync(file).toString('base64')}`

  const rows = []
  let same = 0
  for (const file of files) {
    const [fa, fb] = [path.join(dirA, file), path.join(dirB, file)]
    if (!existsSync(fb)) {
      rows.push([file, `missing from ${b}`])
      continue
    }
    if (readFileSync(fa).equals(readFileSync(fb))) {
      same++
      continue
    }
    const result = await page.evaluate(
      async ({urlA, urlB, tol}) => {
        const load = async (url) => {
          const img = new Image()
          img.src = url
          await img.decode()
          return img
        }
        const [ia, ib] = await Promise.all([load(urlA), load(urlB)])
        if (ia.width !== ib.width || ia.height !== ib.height) {
          return {size: `${ia.width}x${ia.height} -> ${ib.width}x${ib.height}`}
        }
        const pixels = (img) => {
          const canvas = document.createElement('canvas')
          canvas.width = img.width
          canvas.height = img.height
          const ctx = canvas.getContext('2d', {willReadFrequently: true})
          ctx.drawImage(img, 0, 0)
          return ctx.getImageData(0, 0, img.width, img.height).data
        }
        const [da, db] = [pixels(ia), pixels(ib)]
        let over = 0
        let max = 0
        for (let i = 0; i < da.length; i += 4) {
          const d = Math.max(
            Math.abs(da[i] - db[i]),
            Math.abs(da[i + 1] - db[i + 1]),
            Math.abs(da[i + 2] - db[i + 2]),
          )
          if (d > max) max = d
          if (d > tol) over++
        }
        return {over, max, total: da.length / 4}
      },
      {urlA: dataUrl(fa), urlB: dataUrl(fb), tol},
    )
    if (result.size) rows.push([file, `height differs: ${result.size}`])
    else if (result.over < min) same++
    else {
      const share = ((100 * result.over) / result.total).toFixed(2)
      rows.push([file, `${result.over} px differ (${share}%), largest channel gap ${result.max}`])
    }
  }
  await browser.close()

  const width = Math.max(0, ...rows.map(([f]) => f.length))
  for (const [file, note] of rows) process.stdout.write(`${file.padEnd(width)}  ${note}\n`)
  process.stdout.write(
    `\n${same} of ${files.length} match (channel tolerance ${tol}, under ${min} px ignored), ${rows.length} differ\n`,
  )
  if (rows.length) process.exitCode = 1
}

async function conflicts({base = 'http://localhost:3000', only}) {
  const wanted = only ? only.split(',').map((p) => (p.startsWith('/') ? p : `/${p}`)) : PAGES
  const browser = await launch()
  const found = new Map()
  for (const viewport of Object.keys(VIEWPORTS)) {
    const context = await browser.newContext({
      viewport: VIEWPORTS[viewport],
      storageState: {cookies: [{...CONSENT_COOKIE, domain: new URL(base).hostname}], origins: []},
    })
    for (const route of wanted) {
      const page = await context.newPage()
      await page.goto(base + route, {waitUntil: 'load', timeout: 90_000}).catch(() => {})
      await page.waitForTimeout(2_000)
      const elements = await page.evaluate(() =>
        [...document.querySelectorAll('[class]')].map((el) => ({
          classes: el.getAttribute('class') ?? '',
          tag: el.tagName.toLowerCase(),
          text: (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 30),
        })),
      )
      for (const {classes, tag, text} of elements) {
        if (found.has(classes)) continue
        const tokens = classes.split(/\s+/).filter(Boolean)
        const kept = new Set(twMerge(classes).split(/\s+/))
        // A class written twice is harmless; only report one that a different class overrides.
        const losers = tokens.filter(
          (t) => !kept.has(t) && tokens.filter((x) => x === t).length === 1,
        )
        if (!losers.length) continue
        const pairs = losers.map((loser) => {
          const rival = tokens.find(
            (t) => t !== loser && !twMerge(`${loser} ${t}`).split(' ').includes(loser),
          )
          return `${loser} / ${rival}`
        })
        found.set(classes, `${route}  <${tag}> "${text}"  ${pairs.join(', ')}`)
      }
      await page.close()
    }
    await context.close()
  }
  await browser.close()

  for (const line of found.values()) process.stdout.write(`${line}\n`)
  process.stdout.write(`\n${found.size} elements carry conflicting classes\n`)
  if (found.size) process.exitCode = 1
}

const {positional, flags} = parseArgs(process.argv.slice(2))
const [command, first, second] = positional

if (command === 'capture' && first) await capture(first, flags)
else if (command === 'compare' && first && second) await compare(first, second, flags)
else if (command === 'conflicts') await conflicts(flags)
else {
  process.stdout.write(
    'usage:\n' +
      '  ui-screenshots capture <name> [--base http://localhost:3000] [--only about,faq]\n' +
      '  ui-screenshots compare <a> <b> [--tolerance 16] [--min-pixels 50]\n' +
      '  ui-screenshots conflicts [--base http://localhost:3000] [--only about,faq]\n',
  )
  process.exitCode = 1
}
