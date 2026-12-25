/**
 * Renders the App Store / Google Play screenshots from the raw app captures (see capture-store.mjs).
 *
 * Eight frames. Each is a headline, a one-line gloss, and a real screenshot of the running app inside a
 * device frame — except the last, which is a statement card and carries no device. Nothing here draws a
 * fake UI: the phone screens are `public/store/raw/*.png`, straight off localhost:3000.
 *
 * ── Redrawn on 2026-11-29 ─────────────────────────────────────────────────────
 * The set was amber on cream and espresso, and argued "Don't swipe. Search." The site is now navy and
 * gold on light grey (web/styles/tokens.css) and its pitch is docs/positioning.md: say the number, show
 * the object, name the rule. So the frames wear the site's colours and faces, in the manner of the
 * social preview card (src/scenes/OgCard.tsx: flat ground, hairlines, the hero's gold curve under the
 * words that carry the sentence), and each one shows one of the things only Compass can show. What
 * changed and why is in docs/app-store-listing.md, "Store images".
 *
 * ── Why a browser and not an image library ────────────────────────────────────
 * The frames are typography over a gradient with one photographic element, which is a layout problem,
 * and the layout has to re-solve itself at three quite different aspect ratios (0.56 for Play, 0.46 for
 * the App Store phone, 0.75 for the iPad). CSS does that; a canvas library would mean hand-computing
 * every position three times over. It is also the same Playwright the captures already use, so there is
 * no new dependency.
 *
 * ── Three canvases, one design ────────────────────────────────────────────────
 * Type is sized off the canvas *width* and the layout off its *height*, which is the only way one
 * design survives both. Sizing everything off height makes the App Store frame's headline enormous
 * relative to its narrower column; sizing off width leaves the Play frame's device with nowhere to go.
 * The device is measured to fill whatever the header does not want, then bled 10% off the bottom edge —
 * the bleed is what stops the composition reading as a phone floating in a box.
 *
 *   Google Play  1080x1920   (9:16; Play takes 2-8 phone shots, each side 320-3840px)
 *   App Store    1290x2796   (6.9" iPhone — the one size Apple still requires; up to 10)
 *   App Store    2064x2752   (13" iPad — also required, because the build ships as a universal app)
 *
 * ── Why there is an iPad canvas at all ────────────────────────────────────────
 * `TARGETED_DEVICE_FAMILY = "1,2"` in ios/App/App.xcodeproj: the binary is universal, so App Store
 * Connect refuses to accept the version for review until the 13" iPad slot is filled ("You must upload
 * a screenshot for 13-inch iPad displays"). It only takes 2064x2752, 2752x2064, 2048x2732 or 2732x2048
 * — the 6.9" iPhone artwork is rejected on dimensions — and a 13" set is auto-scaled down to the other
 * iPad sizes, so this one canvas is the whole iPad requirement.
 *
 * The device inside the iPad frame is still the *phone* capture, not an iPad one: public/store/raw/ is
 * shot at 390x844 and there is no tablet capture pass. A 4:3 canvas cannot hold a 19.5:9 device at the
 * 76% width the phone canvases give it — the geometry below caps out around 55% — so the iPad frames
 * carry a deliberately larger bleed and a lower "device looks too small" threshold. If the listing ever
 * needs to show the app's actual tablet layout (the `lg:` filter rail rather than the sheet), that is a
 * capture-side change: shoot at 1032x1376 CSS px @2x into raw/ipad/ and point this target at it.
 *
 * ── Fonts ─────────────────────────────────────────────────────────────────────
 * Newsreader for headlines and DM Sans for everything else: the same two faces the product uses
 * (web/styles/tokens.css `heading` / `dm-sans`), loaded from public/fonts/ so the render is offline and
 * deterministic. `npm run fonts` fetches them; render-store runs that check itself and says so if they
 * are missing rather than silently falling back to a system serif.
 * Note (2026-11-29): the site's body face is now Atkinson Hyperlegible Next (`--font-main` in
 * web/styles/globals.css), so that is what sits under the headlines here, and the "Compass" beside the
 * mark is in Cormorant Garamond, the site's `.logo` face. Newsreader stays for the headlines. All
 * three are in public/fonts/ from the same `npm run fonts`.
 *
 * Usage:
 *   node media-creator/scripts/render-store.mjs                  # every canvas, all frames
 *   node media-creator/scripts/render-store.mjs --target play
 *   node media-creator/scripts/render-store.mjs --target ipad
 *   node media-creator/scripts/render-store.mjs --only 1,5,8
 *   node media-creator/scripts/render-store.mjs --no-feature     # skip the Play feature graphic
 *   node media-creator/scripts/render-store.mjs --no-spread      # frames 1 and 2 each on its own (below)
 *
 * Output -> media-creator/out/store/{play,ios,ipad}/NN-<key>.png, plus play/feature-graphic.png.
 */

import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {fileURLToPath} from 'node:url'

import pw from '../../node_modules/@playwright/test/index.js'

const HERE = dirname(fileURLToPath(import.meta.url))
const RAW_DIR = join(HERE, '../public/store/raw')
const FONT_DIR = join(HERE, '../public/fonts')
const WORK_DIR = join(HERE, '../public/store')
// `--spread` writes a whole second set beside the first, so the two can be compared frame for frame
// and either folder uploaded as it is. See SPREADS.
// The other way round since Martin chose the spread (2026-11-29): it is the set, in out/store/, and
// `--no-spread` writes the one with frames 1 and 2 each on its own to out/store-single/.
const SPREAD = !process.argv.includes('--no-spread')
const OUT_ROOT = join(HERE, SPREAD ? '../out/store' : '../out/store-single')
// The mark alone, with no ground of its own (the five shapes of the favicon). It replaced
// icons/icon-512x512.png here on 2026-11-29: that PNG is the mark on a cream tile, which was at home
// on the cream frames and is a beige square on the light grey and navy ones.
const MARK = join(HERE, '../../web/public/favicon.svg')

const args = process.argv.slice(2)
const argOf = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i === -1 ? fallback : args[i + 1]
}
const ONLY = (argOf('only', '') || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)
// `both` predates the iPad canvas and is kept as an alias for `all`, so an old command line does
// not quietly render two thirds of the set.
const TARGET = argOf('target', 'all')
const WITH_FEATURE = !args.includes('--no-feature')

// ─── Palette ──────────────────────────────────────────────────────────────────
// Straight off web/styles/tokens.css, the same values as `brand` in src/theme.ts (this script is
// plain Node and cannot import that file). Both themes are the app's own, so a screenshot's surround
// is the same material as the screen inside it rather than a marketing skin bolted on.
// Until 2026-11-29 this was the amber, cream and espresso of the old site.
const C = {
  navy: '#001026', // --navy: text, primary actions, the dark ground
  gold: '#C5AD81', // --gold: the accent. Never text on a light surface (2.2:1 on white)
  goldDeep: '#715B37', // --gold-deep: the accent as text on a light surface
  white: '#FFFFFF',
  page: '#F5F5F5', // --color-page: the light grey page, and the ground of a light frame
  pageDark: '#0A0A0C', // --black: the dark page, behind a dark capture
  slate: '#272E3A', // --color-surface-inverse: the bezel on a navy frame
  muted: '#59616A', // --grey-600, `fg-muted` on a light surface
  onDarkMuted: 'rgba(255, 255, 255, 0.72)',
  onDarkLine: 'rgba(255, 255, 255, 0.14)',
  onLightLine: 'rgba(0, 16, 38, 0.12)',
  logoPaper: '#F6EDDF', // the cream of the mark's face (web/public/favicon.svg)
}

// ─── Canvases ─────────────────────────────────────────────────────────────────
const TARGETS = {
  play: {dir: 'play', width: 1080, height: 1920, label: 'Google Play phone'},
  ios: {dir: 'ios', width: 1290, height: 2796, label: 'App Store 6.9" iPhone'},
  // 4:3, and the phone in it is the same 19.5:9 capture as the other two. Both overrides follow from
  // that. `bleed`: the device is height-bound on every canvas — its width is whatever its height allows
  // — so a canvas this squat gives it nowhere to grow sideways, and running more of it off the bottom
  // edge is the only lever that makes it read as large. `minDeviceRatio`: the 0.55-of-frame-width alarm
  // below is calibrated for the phone canvases, where the device lands at 0.76; here the geometry tops
  // out near 0.55 with an empty header, so the default threshold would fire on every frame and mean
  // nothing.
  ipad: {
    dir: 'ipad',
    width: 2064,
    height: 2752,
    label: 'App Store 13" iPad',
    bleed: 0.18,
    minDeviceRatio: 0.42,
    // In a spread the phone is sized off the width (0.9 of a frame on the phone canvases). Here that
    // would be 1860px for a capture 1170px wide, and soft; 0.64 keeps it at the capture's own size.
    spreadDevice: 0.64,
    // And the two pulled-out pieces with it. The card is taller than wide, and at the phone canvases'
    // 0.7 it reached up over the sub-line on this squat canvas; the quotation only has to stay wider
    // than its marked passage, which does not wrap.
    spreadCard: 0.46,
    spreadQuote: 0.66,
  },
}

/**
 * The set, in listing order.
 *
 * Order is an argument, not a gallery: 1 is the whole pitch in three words, 2-3 answer "what is there to
 * search", 4-6 are the three things Compass does that its category does not, 7 is the proof, 8 is who
 * owns the thing. A browser who stops after two frames has still had the pitch.
 *
 * ── No price, anywhere in here (App Store guideline 2.3.7) ────────────────────
 * Submission 1.42.0 (11) was rejected because frame 8 read "Free forever" over badges saying "No ads"
 * and "No subscriptions". Apple counts a reference to a *free* or discounted service as a price
 * reference, and price references are not allowed in screenshots — only in the app description, which
 * is why docs/app-store-listing.md still says "free" in the description block and nowhere else.
 * So: no "free", "no subscriptions", "no paywall", "no in-app purchases", "donate", currency symbols
 * or running-cost figures in any headline, sub, badge or captured screen. Frame 8 makes the same
 * argument structurally — open source, member-governed — which is a fact about governance rather than
 * a claim about money.
 *
 * `<em>` in a headline renders amber — one emphasis per frame, on the word the frame is actually about.
 * Copy is the product's own, from web/components/home/home.tsx and web/pages/about.tsx, so the listing
 * and the site make the same claims in the same voice.
 *
 * ── The set since 2026-11-29 ──────────────────────────────────────────────────
 * The order is still an argument, a different one: 1 is the home page's sentence over a member who
 * does what it says; 2, 3 and 6 are the three differences of docs/positioning.md, each shown as the
 * object (a profile at length, answers with how much each matters, an exchange about whether it would
 * work); 4 and 5 are the two rules that produce them (you search, a first message is a paragraph); 7
 * answers "and if nobody is there"; 8 is who owns the thing, in the words that answered the 2.3.7
 * rejection.
 * A browser who stops after three frames has had all three differences' worth of pitch but one.
 *
 * `<em>` no longer turns the words amber: it draws the home hero's gold curve under them (`withCurve`).
 * `<br>` breaks a headline by hand where leaving it to the browser would strand a word.
 * The marked words belong on the headline's last line: there is no room for the curve between two.
 * `size` is the headline's size in `--u` when the default would run to a fourth line.
 * Copy is the site's own again, from web/components/home/home-content.ts: frame 1 is the hero
 * headline of before 2026-12-24, 2 and 6 are captions of "How it goes", 4 and 5 are two of the hero's
 * facts. The other fact ("Truly free. No ads, no subscription.") is the one that may not appear here:
 * see the rule above.
 *
 * Out of the set, with their captures still taken by capture-store.mjs:
 *  - `filters`: a list of filters is what any app can print (docs/positioning.md, "The rule").
 *  - `stats`: shot from production, which still wears the old design. It can come back, in place of
 *    7 or as a ninth frame on the App Store, once the redesign is live there.
 *
 * No number of words per profile is printed. The site reads it live; a store image is frozen until the
 * next upload, and the figure has to be confirmed before it is set in type.
 */
const FRAMES = [
  {
    key: 'profile',
    shot: 'profile.png',
    theme: 'light',
    headline: 'Find a partner<br>and close friends<br>who <em>say what they want</em>.',
    sub: 'Profiles a page long. First messages of a paragraph.',
    size: 7.4,
  },
  {
    key: 'bio',
    shot: 'bio.png',
    theme: 'light',
    headline: 'Profiles are long.<br>People <em>read them</em>.',
    sub: 'Members write at length about who they are, what has to match and what can differ.',
  },
  {
    key: 'matters',
    shot: 'matters.png',
    theme: 'dark',
    headline: 'Say how much<br>each thing <em>matters</em>.',
    sub: 'Every question takes your answer, the answers you would accept, and how important it is to you.',
  },
  {
    key: 'search',
    shot: 'search.png',
    theme: 'light',
    headline: 'No swiping.<br>You <em>search</em>.',
    sub: 'Type a word and read the people who wrote it, or filter by what matters to you.',
  },
  {
    key: 'message',
    shot: 'message.png',
    theme: 'light',
    headline: 'First messages<br>are <em>a paragraph</em>.',
    sub: 'At least 200 characters, about what the person wrote. The button waits until then.',
  },
  {
    key: 'conversation',
    shot: 'conversation.png',
    theme: 'dark',
    headline: 'Whether it would work comes <em>first</em>.',
    sub: 'People say early what they are here for. When it does not fit, they say so kindly.',
  },
  {
    key: 'alert',
    shot: 'alert.png',
    theme: 'light',
    headline: 'Nobody fits yet?<br><em>Get notified</em>.',
    sub: 'Keep the search. We tell you the day someone who matches it joins.',
  },
  {
    key: 'open',
    kind: 'statement',
    theme: 'dark',
    headline: 'Built in the <em>open</em>.',
    sub: 'Every line of Compass is on GitHub. Members write the rules, and vote on them in public.',
    badges: ['Open source', 'Member governed', 'No hidden ranking'],
    footer: 'compassmeet.com',
  },
]

/**
 * Two neighbouring frames drawn as one picture and cut down the middle. The default; `--no-spread`
 * draws the two frames it replaces, from FRAMES, as they were.
 *
 * Both stores lay the screenshots out side by side with a narrow gap, so a thing that runs off the
 * right edge of one frame and comes in at the left edge of the next reads as one object, and pulls
 * the eye from the first frame into the second. Here that object is the phone, centred on the cut,
 * with one member's bio in it.
 *
 * A bio is text, and the cut goes through every line of it. That is accepted, as it is on every
 * listing that does this: what is in the phone is read as "a lot of writing", which is the claim. What
 * has to be *read* is pulled out of the phone and stands whole on one side of the cut, larger than
 * the phone's own type: on the left a piece of the app (`card`, an image from capture-store.mjs), on
 * the right one sentence of the bio set as a quotation. Each half keeps its own headline, because a
 * frame is also seen alone: opened full screen, or as the only one a search result shows.
 *
 * The quotation is the one place this script sets a member's words in type instead of showing a
 * capture of them. So that it cannot drift from the profile, capture-store.mjs holds the same
 * sentence (SPREAD_PASSAGE there) and fails the `bio` shot when the bio no longer contains it.
 * `<em>` in it draws the pen's curve under a passage, as the home page marks Nora's profile.
 *
 * `replaces` names the two frames whose places and file names the halves take.
 */
const SPREADS = [
  {
    replaces: ['profile', 'bio'],
    theme: 'light',
    shot: 'bio.png',
    left: {
      headline: 'Find a partner<br>and close friends<br>who <em>say what they want</em>.',
      sub: 'Profiles a page long. First messages of a paragraph.',
      size: 7.4,
      card: 'card.png',
    },
    right: {
      headline: 'Profiles are long.<br>People <em>read them</em>.',
      sub: 'Members write at length about who they are, what has to match and what can differ.',
      quote:
        'I want kids. <em>I would rather say that early</em> than discover in year three that we wanted different lives.',
      by: 'From Julien’s profile',
    },
  },
]

// ─── Fonts ────────────────────────────────────────────────────────────────────
const FONT_FILES = {
  newsreader: 'Newsreader-latin.woff2',
  dmsans: 'DMSans-latin.woff2',
  atkinson: 'AtkinsonHyperlegibleNext-latin.woff2',
  cormorant: 'CormorantGaramond-500-latin.woff2',
}

const missingFonts = Object.values(FONT_FILES).filter((f) => !existsSync(join(FONT_DIR, f)))
if (missingFonts.length) {
  console.error(
    `missing font file(s): ${missingFonts.join(', ')}\n` + `Run: cd media-creator && npm run fonts`,
  )
  process.exit(1)
}

/**
 * Fonts and images go in as data URIs rather than file:// references.
 *
 * The page is written into public/store/ and opened over file://, where Chromium treats every local
 * file as a distinct opaque origin — a woff2 loaded from a sibling directory is a cross-origin font
 * request and is refused, silently, leaving the headline in a system serif that looks close enough to
 * Newsreader to pass review on screen. Inlining removes the question.
 */
const dataUri = (path, mime) => `data:${mime};base64,${readFileSync(path).toString('base64')}`

const FONT_CSS = `
  @font-face {
    font-family: 'Newsreader';
    src: url('${dataUri(join(FONT_DIR, FONT_FILES.newsreader), 'font/woff2')}') format('woff2');
    font-weight: 400 700;
    font-display: block;
  }
  @font-face {
    font-family: 'DM Sans';
    src: url('${dataUri(join(FONT_DIR, FONT_FILES.dmsans), 'font/woff2')}') format('woff2');
    font-weight: 400 500;
    font-display: block;
  }
  @font-face {
    font-family: 'Atkinson Hyperlegible Next';
    src: url('${dataUri(join(FONT_DIR, FONT_FILES.atkinson), 'font/woff2')}') format('woff2');
    font-weight: 400 600;
    font-display: block;
  }
  @font-face {
    font-family: 'Cormorant Garamond';
    src: url('${dataUri(join(FONT_DIR, FONT_FILES.cormorant), 'font/woff2')}') format('woff2');
    font-weight: 500;
    font-display: block;
  }
`

const ICON_URI = existsSync(MARK) ? dataUri(MARK, 'image/svg+xml') : null
if (!ICON_URI)
  console.warn(`warning: no app icon at ${MARK} — frames render without the brand mark`)

// ─── Geometry ─────────────────────────────────────────────────────────────────
// The capture is 390x844 CSS px. The device frame adds a bezel all round, so its *outer* aspect is
// slightly squarer than the screen's.
const SCREEN_ASPECT = 844 / 390
const BEZEL_RATIO = 0.026 // of the screen width
const DEVICE_W_RATIO = 1 + BEZEL_RATIO * 2
const DEVICE_H_RATIO = SCREEN_ASPECT + BEZEL_RATIO * 2

/**
 * Fit the device into whatever the header actually took.
 *
 * The header is *measured*, not budgeted. A fixed fraction of the canvas is the obvious way to split
 * the frame and it is wrong here: the headlines are between two and five words, they wrap differently
 * at 1080 and at 1290, and a budget that fits the longest one leaves the shortest one floating over a
 * gap — while a budget that fits the shortest silently clips the brand row off the top of the longest.
 * So the page lays the type out first, this reads the height back, and the phone takes the remainder.
 *
 * `bleed` is the fraction of the device that runs off the bottom edge. It is what stops the frame
 * reading as a phone photographed inside a box; a fully contained device looks like a product listing,
 * a bled one looks like a screen you are already inside.
 */
function fitDevice({width, height, headerH, bleed = 0.1}) {
  let deviceH = (height - headerH) / (1 - bleed)
  let screenW = deviceH / DEVICE_H_RATIO
  const maxScreenW = (width * 0.76) / DEVICE_W_RATIO
  if (screenW > maxScreenW) {
    screenW = maxScreenW
    deviceH = screenW * DEVICE_H_RATIO
  }
  const bezel = Math.round(screenW * BEZEL_RATIO)
  return {
    screenW: Math.round(screenW),
    screenH: Math.round(screenW * SCREEN_ASPECT),
    bezel,
    deviceW: Math.round(screenW * DEVICE_W_RATIO),
    deviceH: Math.round(deviceH),
    // How far the device hangs past the bottom edge. Applied as a negative margin against a
    // bottom-aligned stage rather than being baked into the height, so the crop is guaranteed: when the
    // width cap bites — which it does on the taller App Store canvas — the leftover shows up as air
    // between the type and the phone, never as a gap under it.
    bleedPx: Math.round(deviceH * bleed),
    radius: Math.round(screenW * 0.125),
  }
}

// ─── Page ─────────────────────────────────────────────────────────────────────

/**
 * The compass rose from the app mark, oversized and nearly invisible behind the type.
 *
 * A flat gradient at this size reads as a template; something with structure in it reads as artwork.
 *
 * Drawn from favicon.svg's own outline path rather than from icons/icon-512x512.png, because that PNG
 * has an opaque cream ground — laid over the gradient at 5% it is not a faint compass, it is a faint
 * *square* with a compass in it, which is exactly the seam a watermark exists to avoid. The first path
 * in the file is the rose silhouette; everything after it is interior detail that disappears at this
 * opacity anyway.
 */
const ROSE_PATH = (() => {
  const svg = readFileSync(join(HERE, '../../web/public/favicon.svg'), 'utf8')
  // Skip the background rect (`M0 0h512v512H0z`) and take the next path, which is the outline.
  const paths = [...svg.matchAll(/d="([^"]+)"/g)].map((m) => m[1])
  return paths.find((d) => !/^M0 0h512v512H0z$/.test(d)) ?? null
})()

// Off since the redraw of 2026-11-29: the frames are flat, like the site and the social preview card
// ("no gradient, no grain, no glow", src/scenes/OgCard.tsx), and the compass is on the frame as the
// mark in the brand row and as the dial of the last frame. Kept for a set that wants it back.
const WATERMARK = false

function watermark(theme, width) {
  if (!WATERMARK || !ROSE_PATH) return ''
  // Sized and offset so roughly three quarters of the rose is on canvas. An earlier pass cropped it
  // to a corner sliver, which at 6% opacity did not read as a compass at all — it read as a smudge,
  // and a smudge is worse than a clean gradient.
  const size = Math.round(width * 0.72)
  return `
    <svg class="watermark" viewBox="0 0 512 512" aria-hidden="true"
         style="width:${size}px;height:${size}px;
                top:${-Math.round(size * 0.16)}px;right:${-Math.round(size * 0.2)}px;
                opacity:${theme === 'dark' ? 0.06 : 0.05}">
      <path d="${ROSE_PATH}" fill="${theme === 'dark' ? C.white : C.navy}"/>
    </svg>`
}

function backdrop(theme) {
  // One flat colour: the page's light grey, or the navy of the site's dark bands. The two radial
  // glows and the vertical gradient of the old frames went with the amber.
  return `background:${theme === 'dark' ? C.navy : C.page};`
}

/**
 * The home hero's underline, under the words a headline marks with `<em>`.
 *
 * The same path as `HeroHeadline` (web/components/home/home-hero.tsx) and the social preview card,
 * stretched to the words' width and sized in `em` so it follows the type. The stroke is the card's,
 * about twice the site's: a store frame is first seen as a thumbnail a quarter of this size, where
 * the site's 3px line would be under a pixel. Gold on both grounds; it is a line, not text, so the
 * 2.2:1 of gold on light grey is no obstacle.
 */
const withCurve = (headline) =>
  headline.replace(
    /<em>(.*?)<\/em>/g,
    (_, words) =>
      `<span class="marked">${words}<svg viewBox="0 0 540 10" preserveAspectRatio="none" aria-hidden="true">` +
      `<path d="M4 7 C 130 2, 310 1.5, 536 5.5" fill="none" stroke="${C.gold}" stroke-width="5.5" stroke-linecap="round"/>` +
      `</svg></span>`,
  )

/**
 * The compass mark inside two rings and sixteen bearing ticks: the dial of the social preview card
 * (`Dial` in src/scenes/OgCard.tsx), in plain HTML. The mark sits on a disc, because its rose is
 * navy-blue and all but vanishes on a navy ground: the cream of its own face on navy, white with a
 * hairline on light grey.
 */
function dial(size, dark) {
  const middle = Math.round(size * 0.86)
  const disc = Math.round(size * 0.72)
  const ring = (d, color) =>
    `<div style="position:absolute;width:${d}px;height:${d}px;border-radius:50%;` +
    `border:${Math.max(1.5, size / 140)}px solid ${color};box-sizing:border-box"></div>`
  const ticks = Array.from({length: 16}, (_, i) => {
    const cardinal = i % 4 === 0
    const length = Math.round(size * (cardinal ? 0.105 : 0.053))
    const color = cardinal ? C.gold : dark ? 'rgba(197, 173, 129, 0.5)' : 'rgba(197, 173, 129, 0.7)'
    return (
      `<div style="position:absolute;width:${Math.max(2, Math.round(size / (cardinal ? 70 : 104)))}px;` +
      `height:${length}px;border-radius:1px;background:${color};` +
      `transform:rotate(${(360 / 16) * i}deg) translateY(${-size / 2 + length / 2}px)"></div>`
    )
  }).join('')
  return `
    <div class="dial" style="position:relative;flex:none;width:${size}px;height:${size}px;
                             display:flex;align-items:center;justify-content:center">
      ${ring(size, dark ? C.onDarkLine : C.onLightLine)}
      ${ring(middle, dark ? 'rgba(255, 255, 255, 0.24)' : 'rgba(0, 16, 38, 0.2)')}
      ${ticks}
      <div style="position:relative;width:${disc}px;height:${disc}px;border-radius:50%;
                  background:${dark ? C.logoPaper : C.white};
                  border:1.5px solid ${dark ? 'transparent' : C.onLightLine};box-sizing:border-box;
                  display:flex;align-items:center;justify-content:center">
        ${ICON_URI ? `<img src="${ICON_URI}" alt="" style="width:80%;height:80%"/>` : ''}
      </div>
    </div>`
}

/**
 * One frame's HTML.
 *
 * `--u` is the type scale: 1% of the canvas *width*, so every size below is written as a fraction of
 * the frame's own width and holds its proportions across both canvases. Vertical placement is in px off
 * the geometry, which is measured from the height. Mixing the two is deliberate — see the note on
 * `geometry`.
 */
function frameHtml(frame, target) {
  const {width, height} = target
  const dark = frame.theme === 'dark'
  const ink = dark ? C.white : C.navy
  const muted = dark ? C.onDarkMuted : C.muted
  // The brand base is 2.7:1 on the light canvas, under AA even for display type. One ramp step down
  // clears it; the ramp inverts in dark mode, so there the *lighter* amber is the legible one. Same
  // reasoning as the `text-primary-600` note in web/components/home/home.tsx.
  // Now gold, with the same split and for the same reason: gold as text only on navy (8.8:1), and
  // the deep gold of `accent-fg` on the light page (5.9:1).
  const accent = dark ? C.gold : C.goldDeep
  const line = dark ? C.onDarkLine : C.onLightLine

  // The mark on a small disc and the name in the site's wordmark face, as in the site's header.
  const brand = ICON_URI
    ? `<div class="brand">
         <span class="disc"><img src="${ICON_URI}" alt=""/></span>
         <span class="name">Compass</span>
       </div>`
    : ''

  const body =
    frame.kind === 'statement'
      ? `
      <div class="statement">
        ${dial(Math.round(width * 0.34), dark)}
        <h1>${withCurve(frame.headline)}</h1>
        <p class="sub">${frame.sub}</p>
        <div class="badges">
          ${(frame.badges ?? []).map((b) => `<span>${b}</span>`).join('')}
        </div>
        <div class="footer">${frame.footer ?? ''}</div>
      </div>`
      : `
      <div class="header">
        ${brand}
        <h1>${withCurve(frame.headline)}</h1>
        <p class="sub">${frame.sub}</p>
      </div>
      <div class="stage">
        <div class="device">
          <div class="screen">
            <img src="raw/${frame.theme}/${frame.shot}" alt=""/>
          </div>
        </div>
      </div>`

  return `<!doctype html>
<html><head><meta charset="utf-8"><style>
${FONT_CSS}
* { margin:0; padding:0; box-sizing:border-box; }
html, body { width:${width}px; height:${height}px; overflow:hidden; }
body {
  /* The type scale: 1% of the canvas *width*. Every size below is a fraction of the frame's own width,
     which is what lets one design hold its proportions across two different aspect ratios. Vertical
     placement is in px, computed from the measured header — see fitDevice. */
  --u: ${width / 100}px;
  /* Filled in after the header is measured. */
  --device-w: 0px; --device-h: 0px; --bezel: 0px; --radius: 0px; --bleed: 0px;
  position:relative;
  display:flex; flex-direction:column;
  ${backdrop(frame.theme)}
  font-family:'Atkinson Hyperlegible Next', system-ui, sans-serif;
  -webkit-font-smoothing:antialiased;
}

.watermark { position:absolute; pointer-events:none; }

/* ── Header ─────────────────────────────────────────────────────────────── */
.header {
  position:relative; z-index:2;
  flex:none;
  padding:calc(var(--u) * 8) calc(var(--u) * 8) calc(var(--u) * 5.4);
  display:flex; flex-direction:column; gap:calc(var(--u) * 2.4);
  /* Both filled in after the device is fitted. The header is measured at its natural height first;
     it is then stretched to whatever the device left over and its contents re-centred inside that.
     Without this the leftover all lands in one place — a lake between the sub-line and the phone,
     which on the 2796px canvas (where the width cap bites hardest) was about 330px of nothing. */
  height:var(--header-h, auto);
  justify-content:var(--header-justify, flex-start);
}

.brand {
  display:flex; align-items:center; gap:calc(var(--u) * 1.6);
  margin-bottom:calc(var(--u) * 2);
}
.brand .disc {
  width:calc(var(--u) * 6.4); height:calc(var(--u) * 6.4);
  border-radius:50%;
  display:flex; align-items:center; justify-content:center;
  /* The mark's rose is navy-blue: on the navy frames it needs the cream of its own face under it,
     and on the light ones a white disc with a hairline, as on the social preview card. */
  background:${dark ? C.logoPaper : C.white};
  box-shadow:0 0 0 1px ${dark ? 'transparent' : C.onLightLine};
}
.brand .disc img { width:76%; height:76%; display:block; }
.brand .name {
  font-family:'Cormorant Garamond', Georgia, serif;
  font-size:calc(var(--u) * 4.4); font-weight:500;
  line-height:1;
  color:${ink};
}

h1 {
  font-family:'Newsreader', Georgia, serif;
  /* 600 and tight, the displayTitle of the home hero. It was 700 at 8.2 for headlines of two to
     five words; the sentences are longer now and a frame may set its own size. */
  font-weight:600;
  font-size:calc(var(--u) * ${frame.size ?? 8});
  /* The hero's leading, which leaves no room for a curve between two lines: mark words of the last
     line only. Under "long" in "Profiles are long. / People read them." it cut through the g and sat
     on the "th" below, at any leading that still read as one headline. */
  line-height:1.1;
  letter-spacing:-0.02em;
  color:${ink};
  text-wrap:balance;
}
h1 em { font-style:normal; color:${accent}; }
/* The marked words stay on one line, since one curve cannot follow a line break. */
h1 .marked { position:relative; display:inline-block; white-space:nowrap; }
h1 .marked svg {
  position:absolute; left:0; top:calc(100% - 0.07em);
  width:100%; height:0.16em; overflow:visible;
}

.sub {
  font-size:calc(var(--u) * 3.2);
  line-height:1.4;
  color:${muted};
  max-width:calc(var(--u) * 82);
  text-wrap:pretty;
}

/* ── Device ─────────────────────────────────────────────────────────────── */
.stage {
  position:relative; z-index:1;
  flex:1; min-height:0;
  display:flex; justify-content:center; align-items:flex-end;
}

.device {
  width:var(--device-w); height:var(--device-h);
  flex:none;
  margin-bottom:calc(-1 * var(--bleed));
  padding:var(--bezel);
  border-radius:calc(var(--radius) + var(--bezel));
  /* A brighter bezel on the dark frames. The same near-black rail that reads as a device against a
     cream backdrop simply vanishes against an espresso one — the screen ends up looking like a hole cut
     in the background rather than a phone sitting in front of it. The rim light is doing the work the
     drop shadow does on the light frames. */
  /* Flat now, like everything else on the frame: navy on the light page, the footer's slate on navy
     (navy on navy is the hole described above). */
  background:${dark ? C.slate : C.navy};
  /* Two shadows, not one: a wide soft pool that lifts the device off the gradient, and a tight dark one
     under the top edge so the bezel reads as having thickness rather than as a printed outline. */
  /* One soft pool on the light frames, where a navy slab straight on light grey looked pasted on,
     and a hairline rim on the navy ones, where a shadow has nothing to fall on. */
  box-shadow:${
    dark
      ? `inset 0 0 0 1px rgba(255,255,255,0.22)`
      : `0 calc(var(--u) * 3.6) calc(var(--u) * 7) calc(var(--u) * -2.4) rgba(0,16,38,0.34)`
  };
}
.screen {
  width:100%; height:100%;
  border-radius:var(--radius);
  overflow:hidden;
  background:${dark ? C.pageDark : C.page};
}
.screen img {
  width:100%; height:100%;
  object-fit:cover; object-position:top center;
  display:block;
  /* No per-frame vertical crop. The capture and the screen cutout share one aspect ratio, so any
     zoom that trims the top trims the sides by the same factor — which on the composer shot ate the
     first letter of every line. Cropping vertically alone would mean a shorter device for that one
     frame, and a stubbier phone in the middle of the set is a worse artefact than the sliver of
     dimmed backdrop above a modal sheet, which is what the app actually looks like there. */
}

/* ── Statement frame ────────────────────────────────────────────────────── */
.statement {
  position:relative; z-index:2;
  flex:1;
  padding:0 calc(var(--u) * 9);
  display:flex; flex-direction:column;
  align-items:center; justify-content:center; text-align:center;
  gap:calc(var(--u) * 3);
  /* Optically centred, not mathematically. With the block dead-centre the eye reads it as sitting low,
     because the frame below it is empty and the frame above it is not — the wordmark, the headline and
     the badges are all top-weighted. A nudge up of a few percent of the height fixes that; the pinned
     footer then occupies the space that nudge opens at the bottom. */
  padding-bottom:calc(var(--u) * 12);
}
.statement .dial { margin-bottom:calc(var(--u) * 4); }
.statement h1 { font-size:calc(var(--u) * 9.4); }
.statement .sub { max-width:calc(var(--u) * 72); }

.badges {
  display:flex; flex-wrap:wrap; justify-content:center;
  gap:calc(var(--u) * 1.8);
  margin-top:calc(var(--u) * 2.4);
}
.badges span {
  font-size:calc(var(--u) * 2.45); font-weight:500;
  color:${ink};
  padding:calc(var(--u) * 1.3) calc(var(--u) * 3);
  border-radius:999px;
  /* Hairline pills, the site's choice pill: no fill on navy, white on the light page. */
  background:${dark ? 'transparent' : C.white};
  box-shadow:inset 0 0 0 1.5px ${dark ? 'rgba(255,255,255,0.28)' : line};
}
.footer {
  margin-top:calc(var(--u) * 5.5);
  font-size:calc(var(--u) * 2.6); font-weight:500;
  letter-spacing:calc(var(--u) * 0.12);
  color:${accent};
}
.statement .footer {
  /* Pinned rather than flowed. In the flow it sits directly under the badges and leaves the bottom
     fifth of the frame empty, which on a 2796px canvas is a lot of nothing. */
  position:absolute; left:0; right:0;
  bottom:calc(var(--u) * 7.5);
  margin-top:0;
}
.statement .footer::before {
  content:'';
  display:block; width:calc(var(--u) * 9); height:2px;
  margin:0 auto calc(var(--u) * 3.4);
  background:${line};
}
</style></head>
<body>
${watermark(frame.theme, width)}
${body}
</body></html>`
}

/**
 * A spread's HTML: one page two frames wide, cut in two by the screenshot's clip.
 *
 * The styles are a frame's own, taken from `frameHtml` so that the two cannot drift: type, brand row,
 * device, screen. What a spread adds is below them: two halves with a header each, the device placed
 * by hand on the cut instead of in a stage, and the two pulled-out pieces.
 */
function spreadHtml(spread, target) {
  const {width, height} = target
  const css = frameHtml({theme: spread.theme, headline: '', sub: '', shot: spread.shot}, target)
    .split('<style>')[1]
    .split('</style>')[0]
  const brand = ICON_URI
    ? `<div class="brand">
         <span class="disc"><img src="${ICON_URI}" alt=""/></span>
         <span class="name">Compass</span>
       </div>`
    : ''
  const half = (side, part) => `
    <div class="half ${side}">
      <div class="header">
        ${brand}
        <h1 style="font-size:calc(var(--u) * ${part.size ?? 8})">${withCurve(part.headline)}</h1>
        <p class="sub">${part.sub}</p>
      </div>
    </div>`

  return `<!doctype html>
<html><head><meta charset="utf-8"><style>
${css}
html, body { width:${width * 2}px; }
body { display:block; }
.half { position:absolute; top:0; left:0; width:${width}px; height:${height}px; }
.half.right { left:${width}px; }

/* On the cut, from just under the taller of the two headers to past the bottom edge. */
.device {
  position:absolute; z-index:1;
  left:calc(${width}px - var(--device-w) / 2); top:var(--device-top);
  margin:0;
}

/* The two pieces pulled out of the phone. Each stays on its own side of the cut. */
.pulled {
  position:absolute; z-index:3;
  border-radius:calc(var(--u) * 3.2);
  background:${C.white};
  box-shadow:
    0 0 0 1px ${C.onLightLine},
    0 calc(var(--u) * 3) calc(var(--u) * 6) calc(var(--u) * -2) rgba(0,16,38,0.30);
  overflow:hidden;
}
/* The card stands on the bottom margin: it is the top of a profile, portrait first, and taller than
   it is wide, so where its top lands is whatever its height leaves. */
.pulled.card { width:var(--card-w); left:calc(var(--u) * 6); bottom:calc(var(--u) * 6); }
.pulled.card img { display:block; width:100%; }
.pulled.quote {
  width:var(--quote-w);
  left:calc(${width * 2}px - var(--u) * 6 - var(--quote-w)); top:var(--quote-top);
  padding:calc(var(--u) * 5) calc(var(--u) * 5) calc(var(--u) * 4.4);
}
.quote blockquote {
  font-family:'Newsreader', Georgia, serif;
  font-style:italic; font-weight:400;
  font-size:calc(var(--u) * 4.5); line-height:1.32;
  color:${C.navy};
  text-wrap:pretty;
}
.quote .marked { position:relative; display:inline-block; white-space:nowrap; }
.quote .marked svg {
  position:absolute; left:0; top:calc(100% - 0.12em);
  width:100%; height:0.16em; overflow:visible;
}
.quote figcaption {
  margin-top:calc(var(--u) * 3.2);
  font-size:calc(var(--u) * 2.3); font-weight:600;
  letter-spacing:0.08em; text-transform:uppercase;
  color:${C.goldDeep};
}
</style></head>
<body>
${half('left', spread.left)}
${half('right', spread.right)}
<div class="device">
  <div class="screen">
    <img src="raw/${spread.theme}/${spread.shot}" alt=""/>
  </div>
</div>
<div class="pulled card"><img src="raw/${spread.theme}/${spread.left.card}" alt=""/></div>
<figure class="pulled quote">
  <blockquote>“${withCurve(spread.right.quote)}”</blockquote>
  <figcaption>${spread.right.by}</figcaption>
</figure>
</body></html>`
}

/**
 * Where a spread's device and its two pulled-out pieces go, from the two measured headers.
 *
 * The device is sized off the frame's *width*, not fitted into the height left over as in a single
 * frame: it is meant to be larger than one frame can hold, and it runs off the bottom at whatever
 * point the canvas ends. The pieces are staggered, the quotation high and the card on the bottom
 * margin, so the pair does not read as two columns of a table.
 */
function fitSpread({width, height, headerH, device = 0.9, card = 0.7, quote = 0.7}) {
  const deviceW = Math.round(width * device)
  const screenW = deviceW / DEVICE_W_RATIO
  const below = height - headerH
  return {
    deviceW,
    deviceH: Math.round(screenW * DEVICE_H_RATIO),
    bezel: Math.round(screenW * BEZEL_RATIO),
    radius: Math.round(screenW * 0.125),
    deviceTop: Math.round(headerH),
    cardW: Math.round(width * card),
    quoteW: Math.round(width * quote),
    quoteTop: Math.round(headerH + below * 0.2),
  }
}

/**
 * The Play listing's feature graphic — 1024x500, landscape, and the one asset that is not a screenshot.
 *
 * Google crops and overlays this in several places, so nothing load-bearing goes near an edge and the
 * whole composition is centred.
 */
function featureHtml() {
  const width = 1024
  const height = 500
  // The social preview card's composition at Play's size (src/scenes/OgCard.tsx): the home headline on
  // two lines with the curve, one line under it, the dial on the right, on the light page, which is
  // the surface Martin chose for the card. The line under it stops before the card's "Free, no ads,
  // no investors": Play has no rule against it, but one set of words for both stores is one less
  // thing to get wrong, and the same graphic is the natural still for an App Store preview.
  return `<!doctype html>
<html><head><meta charset="utf-8"><style>
${FONT_CSS}
* { margin:0; padding:0; box-sizing:border-box; }
html, body { width:${width}px; height:${height}px; overflow:hidden; }
body {
  --u: ${width / 100}px;
  position:relative;
  ${backdrop('light')}
  font-family:'Atkinson Hyperlegible Next', system-ui, sans-serif;
  -webkit-font-smoothing:antialiased;
  display:flex; align-items:center; justify-content:space-between; gap:calc(var(--u) * 4);
  padding:0 calc(var(--u) * 6.5);
}
.watermark { position:absolute; pointer-events:none; }
.copy { position:relative; z-index:2; }
h1 {
  font-family:'Newsreader', Georgia, serif;
  font-weight:600; font-size:calc(var(--u) * 5.1); line-height:1.1;
  letter-spacing:-0.02em;
  color:${C.navy};
  white-space:nowrap;
}
h1 .marked { position:relative; display:inline-block; white-space:nowrap; }
h1 .marked svg {
  position:absolute; left:0; top:calc(100% - 0.07em);
  width:100%; height:0.16em; overflow:visible;
}
p {
  margin-top:calc(var(--u) * 3);
  font-size:calc(var(--u) * 2.5); line-height:1.4; color:${C.muted};
}
</style></head>
<body>
${watermark('light', width)}
<div class="copy">
  <h1>${withCurve('Find a partner and close friends<br>who <em>say what they want</em>.')}</h1>
  <p>Profiles a page long. First messages of a paragraph.</p>
</div>
${dial(190, false)}
</body></html>`
}

// ─── Render ───────────────────────────────────────────────────────────────────

const selected = FRAMES.filter(
  (f, i) => ONLY.length === 0 || ONLY.includes(String(i + 1)) || ONLY.includes(f.key),
)
const ALL = TARGET === 'all' || TARGET === 'both'
const targets = ALL ? Object.values(TARGETS) : [TARGETS[TARGET]]
if (targets.some((t) => !t)) {
  console.error(`--target must be one of: ${Object.keys(TARGETS).join(', ')}, all`)
  process.exit(1)
}

mkdirSync(WORK_DIR, {recursive: true})

const browser = await pw.chromium.launch()
const missingShots = []

for (const target of targets) {
  const outDir = join(OUT_ROOT, target.dir)
  mkdirSync(outDir, {recursive: true})
  console.log(`\n${target.label} — ${target.width}x${target.height}`)

  const page = await browser.newPage({
    viewport: {width: target.width, height: target.height},
    deviceScaleFactor: 1,
  })

  // The spreads already drawn for this canvas: the second frame of a pair finds its file written.
  const drawn = new Set()

  for (const [i, frame] of selected.entries()) {
    const n = String(FRAMES.indexOf(frame) + 1).padStart(2, '0')
    const spread = SPREAD ? SPREADS.find((sp) => sp.replaces.includes(frame.key)) : undefined
    if (spread) {
      if (drawn.has(spread)) continue
      drawn.add(spread)
      const needed = [spread.shot, spread.left.card].filter(
        (f) => !existsSync(join(RAW_DIR, spread.theme, f)),
      )
      if (needed.length) {
        missingShots.push(...needed.map((f) => `${spread.theme}/${f}`))
        console.warn(
          `  – spread ${spread.replaces.join('+')}: missing ${needed.join(', ')}, skipped`,
        )
        continue
      }
      // Its own page, two frames wide; the two files are the two halves of one screenshot.
      const wide = await browser.newPage({
        viewport: {width: target.width * 2, height: target.height},
        deviceScaleFactor: 1,
      })
      const htmlPath = join(
        WORK_DIR,
        `.frame-${target.dir}-spread-${spread.replaces.join('-')}.html`,
      )
      writeFileSync(htmlPath, spreadHtml(spread, target))
      await wide.goto(`file://${htmlPath}`, {waitUntil: 'load'})
      await wide.evaluate(() => document.fonts.ready)
      const headerH = await wide.evaluate(() =>
        Math.max(
          ...Array.from(document.querySelectorAll('.header')).map(
            (h) => h.getBoundingClientRect().height,
          ),
        ),
      )
      const g = fitSpread({
        width: target.width,
        height: target.height,
        headerH,
        device: target.spreadDevice,
        card: target.spreadCard,
        quote: target.spreadQuote,
      })
      await wide.evaluate((vars) => {
        const s = document.body.style
        s.setProperty('--device-w', `${vars.deviceW}px`)
        s.setProperty('--device-h', `${vars.deviceH}px`)
        s.setProperty('--bezel', `${vars.bezel}px`)
        s.setProperty('--radius', `${vars.radius}px`)
        s.setProperty('--device-top', `${vars.deviceTop}px`)
        s.setProperty('--card-w', `${vars.cardW}px`)
        s.setProperty('--quote-w', `${vars.quoteW}px`)
        s.setProperty('--quote-top', `${vars.quoteTop}px`)
      }, g)
      // A pulled-out piece that crosses the cut is cut, and then neither frame can be read alone.
      const crossing = await wide.evaluate(
        (w) =>
          Array.from(document.querySelectorAll('.pulled'))
            .map((el) => [el.className, el.getBoundingClientRect()])
            .filter(([, r]) => r.left < w && r.right > w)
            .map(([name]) => name),
        target.width,
      )
      if (crossing.length) console.warn(`  ! spread: ${crossing.join(', ')} crosses the cut`)
      const spilling = await wide.evaluate(() => {
        const q = document.querySelector('.pulled.quote').getBoundingClientRect()
        return Array.from(document.querySelectorAll('.quote .marked')).some(
          (m) => m.getBoundingClientRect().right > q.right - 8,
        )
      })
      if (spilling) console.warn('  ! spread: the marked passage is wider than its card')
      // The card is as tall as its capture makes it. On a squat canvas it can reach up into the type.
      const overHeader = await wide.evaluate(
        (h) => document.querySelector('.pulled.card').getBoundingClientRect().top < h - 8,
        headerH,
      )
      if (overHeader)
        console.warn('  ! spread: the card reaches into the header — lower spreadCard')
      await wide
        .evaluate(() =>
          Promise.all(Array.from(document.images).map((im) => im.decode().catch(() => {}))),
        )
        .catch(() => {})
      await wide.waitForTimeout(120)
      for (const [side, key] of spread.replaces.entries()) {
        const number = String(FRAMES.findIndex((f) => f.key === key) + 1).padStart(2, '0')
        await wide.screenshot({
          path: join(outDir, `${number}-${key}.png`),
          clip: {x: side * target.width, y: 0, width: target.width, height: target.height},
        })
        console.log(`  ✓ ${number}-${key}.png (${side === 0 ? 'left' : 'right'} half of a spread)`)
      }
      await wide.close()
      continue
    }
    if (frame.shot && !existsSync(join(RAW_DIR, frame.theme, frame.shot))) {
      missingShots.push(`${frame.theme}/${frame.shot}`)
      console.warn(`  – ${n}-${frame.key}: no raw/${frame.theme}/${frame.shot} yet, skipped`)
      continue
    }
    // Written next to raw/ so the <img src="raw/..."> is a same-directory relative path; the fonts and
    // the icon are already inlined, so this file is the only thing on disk the page needs.
    const htmlPath = join(WORK_DIR, `.frame-${target.dir}-${frame.key}.html`)
    writeFileSync(htmlPath, frameHtml(frame, target))
    await page.goto(`file://${htmlPath}`, {waitUntil: 'load'})
    // Before anything is measured. Newsreader is a good deal tighter than the fallback serif, so a
    // header measured mid-swap is a header measured for the wrong typeface.
    await page.evaluate(() => document.fonts.ready)

    if (frame.kind !== 'statement') {
      const headerH = await page.evaluate(
        () => document.querySelector('.header').getBoundingClientRect().height,
      )
      const g = fitDevice({
        width: target.width,
        height: target.height,
        headerH,
        bleed: target.bleed ?? 0.1,
      })
      // What the device actually left. Never less than the type needs — fitDevice derives the device
      // from `headerH` and only ever shrinks it further against the width cap.
      g.headerH = Math.max(headerH, Math.round(target.height - g.deviceH * 0.9))
      await page.evaluate((vars) => {
        const s = document.body.style
        s.setProperty('--device-w', `${vars.deviceW}px`)
        s.setProperty('--device-h', `${vars.deviceH}px`)
        s.setProperty('--bezel', `${vars.bezel}px`)
        s.setProperty('--radius', `${vars.radius}px`)
        s.setProperty('--bleed', `${vars.bleedPx}px`)
        s.setProperty('--header-h', `${vars.headerH}px`)
        s.setProperty('--header-justify', 'center')
      }, g)
      // A headline that wraps to three lines eats the frame from the top. The phone still bleeds
      // correctly, it just gets small — which is the one failure this layout cannot detect visually,
      // because every other proportion still looks deliberate.
      if (g.deviceW < target.width * (target.minDeviceRatio ?? 0.55)) {
        console.warn(
          `  ! ${frame.key}: device is only ${Math.round((g.deviceW / target.width) * 100)}% of the ` +
            `frame width (header ${Math.round(headerH)}px) — the headline is probably too long.`,
        )
      }
    }

    await page
      .evaluate(() =>
        Promise.all(Array.from(document.images).map((im) => im.decode().catch(() => {}))),
      )
      .catch(() => {})
    await page.waitForTimeout(120)
    const file = join(outDir, `${n}-${frame.key}.png`)
    await page.screenshot({path: file})
    console.log(`  ✓ ${n}-${frame.key}.png`)
  }

  await page.close()
}

if (WITH_FEATURE && (ALL || TARGET === 'play') && ONLY.length === 0) {
  const outDir = join(OUT_ROOT, 'play')
  mkdirSync(outDir, {recursive: true})
  const htmlPath = join(WORK_DIR, '.frame-feature.html')
  writeFileSync(htmlPath, featureHtml())
  const page = await browser.newPage({viewport: {width: 1024, height: 500}, deviceScaleFactor: 1})
  await page.goto(`file://${htmlPath}`, {waitUntil: 'load'})
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(120)
  await page.screenshot({path: join(outDir, 'feature-graphic.png')})
  await page.close()
  console.log('\nfeature graphic — 1024x500\n  ✓ feature-graphic.png')
}

await browser.close()

if (missingShots.length) {
  console.warn(
    `\nMissing raw captures: ${[...new Set(missingShots)].join(', ')}\n` +
      `Most of those need a signed-in session. Run:\n` +
      `  node media-creator/scripts/capture-store.mjs --login   # once, sign in, close the window\n` +
      `  node media-creator/scripts/capture-store.mjs\n` +
      `  node media-creator/scripts/capture-store.mjs --theme dark`,
  )
}

console.log(`\noutput -> media-creator/out/store/`)
