// Compass brand tokens, mirrored from web/styles/globals.css and the logo artwork.
// Keep these in sync if the web palette changes.
export const colors = {
  // Warm neutrals
  cream: '#F7F4EF', // canvas-50 — cards / light surfaces
  creamGlow: '#FAF3E9', // primary-50 — subtle glow tint
  ink: '#1E1A14', // ink-900 — deep warm black
  espresso: '#2C2416', // canvas-950 — dark espresso
  espressoDeep: '#0F0D0A', // deepest depth

  // Primary amber ramp (primary-500 base)
  amber: '#C17F3E',
  amberLight: '#D09352', // primary-400
  amberBright: '#DCAB71', // primary-300
  amberDeep: '#A6682E', // primary-600

  // Accents pulled straight from the compass logo
  logoBlue: '#1D384B',
  logoRed: '#E94734',

  // Light-surface ramp, matching the per-profile OG card (web/pages/api/og/profile.tsx)
  canvas100: '#EDE8E0', // canvas-100 — page background
  canvas200: '#E8D5BC', // canvas-200 — tag pills / warm dividers
  ink600: '#786C5C', // ink-600 — secondary text
  ink500: '#8C8070', // ink-500 — tertiary text
  amberPale: '#F3E4CE', // primary-100
  amberEmber: '#855022', // primary-700 — text-safe amber on cream
} as const

// Note (2026-11-29): the web palette above is no longer the site's. The site moved to navy and gold
// (web/styles/tokens.css); `colors` is kept for the video scenes, which still use it. The social
// preview cards (scenes/OgCard.tsx) use `brand` below instead.
//
// The current web tokens, read from web/styles/tokens.css, plus the logo's own three colours from
// web/public/favicon.svg. Keep in sync with those two files.
export const brand = {
  navy: '#001026', // --navy: text, primary actions, the dark ground
  gold: '#C5AD81', // --gold: the accent. Never text on a light surface (2.2:1 on white)
  white: '#FFFFFF', // --white
  page: '#F5F5F5', // --color-page: the light grey page
  slate: '#272E3A', // --color-surface-inverse: footer and dark bands
  grey600: '#59616A', // --grey-600, `fg-muted` on a light surface
  // On a dark band (tokens.css §4): `fg-muted` and `line` as white at an opacity.
  onDarkMuted: 'rgba(255, 255, 255, 0.72)',
  onDarkLine: 'rgba(255, 255, 255, 0.14)',
  // `line` on a light surface: navy at 12%.
  onLightLine: 'rgba(0, 16, 38, 0.12)',

  // The logo artwork (web/public/favicon.svg, light-mode classes).
  logoInk: '#1D384B',
  logoPaper: '#F6EDDF',
  logoRed: '#E94734',
} as const

// The Instagram posts about the spaces (scenes/SpacePostVegan.tsx). Deliberately louder than `brand`:
// a feed post is seen among photographs, where the site's navy on light grey reads as a document.
// Each space has a palette of its own, so three posts in a row do not look like one post three
// times; the logo mark and the last slide's layout are what they share. These colours are not web
// tokens and are used nowhere on the site.
export const spacePalettes = {
  vegan: {
    forest: '#12402F', // the dark ground, and the text on the light ones
    leaf: '#2E9E5E',
    lime: '#D4EC6A', // the accent: curve, pills, arrows
    cream: '#FFF8E8', // the light ground, and the text on forest
    pink: '#FFC2D1',
    sun: '#FFD166',
    sky: '#A9DDF3',
    coral: '#FF7A59',
    onForestMuted: 'rgba(255, 248, 232, 0.74)',
    onCreamMuted: 'rgba(18, 64, 47, 0.72)',
  },
  // The typographic one: three colours and paper, type that fills the slide, emoji as small marks.
  // Navy and gold as on the site, a step brighter, with a coral the site does not have.
  impact: {
    navy: '#0C1D40', // the dark ground, and the text on the light ones
    gold: '#F4B942', // the accent on navy, and a ground of its own
    coral: '#FF6F59',
    paper: '#FBF4E6', // the light ground, and the text on navy
    onNavyMuted: 'rgba(251, 244, 230, 0.72)',
    onNavyLine: 'rgba(251, 244, 230, 0.22)',
    onPaperMuted: 'rgba(12, 29, 64, 0.7)',
    onPaperLine: 'rgba(12, 29, 64, 0.16)',
  },
  // The checklist one: ticks, a profile card, a switch. Cool colours, apart from one yellow.
  'covid-conscious': {
    indigo: '#231F5C', // the dark ground, and the text on the light ones
    teal: '#12706B',
    aqua: '#BDEDE3',
    violet: '#CDBDFF',
    lilac: '#F3EEFF', // the light ground, and the text on the dark ones
    sun: '#FFE07A',
    white: '#FFFFFF',
    onDarkMuted: 'rgba(243, 238, 255, 0.76)',
    onLightMuted: 'rgba(35, 31, 92, 0.7)',
  },
} as const

// System-font stack only — no network fetch at render time, so renders are reproducible offline.
export const fonts = {
  display: '"Segoe UI", -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',

  // The real web faces (see web/pages/_document.tsx and web/styles/tokens.css). Only usable in a
  // scene that imports ./components/BrandFonts — that module loads the woff2 files from
  // public/fonts (`npm run fonts`) and blocks the render until they are ready.
  heading: '"Newsreader", Georgia, serif', // h1–h6 on the site
  body: '"DM Sans", "Segoe UI", sans-serif', // body copy
  // Note (2026-11-29): the site's body face is now Atkinson Hyperlegible Next (`--font-main` in
  // web/styles/globals.css); DM Sans above is kept for the old card (scenes/OgCardV1.tsx).
  text: '"Atkinson Hyperlegible Next", "Segoe UI", sans-serif', // body copy on the site today
  wordmark: '"Cormorant Garamond", Georgia, serif', // the `.logo` wordmark
} as const

// Output formats. Same scenes, different canvas — layouts adapt via useVideoConfig().
//  - post:  4:5 portrait, the tallest ratio Instagram allows in-feed (primary).
//  - story: 9:16 vertical, full-screen Stories / Reels (secondary).
//  - og:    1.91:1, the OpenGraph / Twitter `summary_large_image` card (a still, not a video).
export const FORMATS = {
  post: {width: 1080, height: 1350, fps: 30},
  story: {width: 1080, height: 1920, fps: 30},
  og: {width: 1200, height: 630, fps: 30},
} as const

// Design reference height (the story format). Scenes are tuned against this;
// the shorter post format compacts where needed.
export const DESIGN_HEIGHT = FORMATS.story.height
