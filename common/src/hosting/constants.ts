import {type SpaceSlug} from 'common/spaces'

export const IS_WEBVIEW_DEV_PHONE = process.env.NEXT_PUBLIC_WEBVIEW_DEV_PHONE === '1'
export const IS_LOCAL_ANDROID =
  IS_WEBVIEW_DEV_PHONE || process.env.NEXT_PUBLIC_LOCAL_ANDROID === '1'
export const IS_WEBVIEW = !!process.env.NEXT_PUBLIC_WEBVIEW
// `K_SERVICE` is set by Cloud Run itself. GOOGLE_CLOUD_PROJECT comes from our own config, and losing it
// alone must not turn a deployment into "local", which skips the internal-route key check.
export const IS_GOOGLE_CLOUD = !!process.env.GOOGLE_CLOUD_PROJECT || !!process.env.K_SERVICE
export const IS_VERCEL = !!process.env.NEXT_PUBLIC_VERCEL
export const IS_DEPLOYED = IS_GOOGLE_CLOUD || IS_VERCEL || IS_WEBVIEW
export const IS_LOCAL = !IS_DEPLOYED
export const HOSTING_ENV = IS_GOOGLE_CLOUD
  ? 'Google Cloud'
  : IS_VERCEL
    ? 'Vercel'
    : IS_WEBVIEW
      ? 'WebView'
      : IS_LOCAL
        ? 'local'
        : 'unknown'

if (IS_LOCAL && !process.env.ENVIRONMENT && !process.env.NEXT_PUBLIC_FIREBASE_ENV) {
  console.warn('No ENVIRONMENT set, defaulting to DEV')
  process.env.ENVIRONMENT = 'DEV'
}

export const SENTRY_DSN =
  'https://4e5d3b0aa566e8aaae97298398a1ad37@o4510975610060800.ingest.de.sentry.io/4510975611699280'

export const PNG_LOGO = 'https://www.compassmeet.com/icons/icon-512x512.png'

/**
 * The default social preview card — what WhatsApp, X, Slack, LinkedIn etc. show for a shared
 * compassmeet.com link. 1200×630, the 1.91:1 `summary_large_image` slot.
 *
 * Rendered from media-creator (`npm run still:og`), stored in Cloudflare R2, and pulled into
 * web/public/images at build time by web/scripts/fetch-media.mjs — so it is served same-origin.
 *
 * The filename is versioned deliberately: WhatsApp and X cache a preview image *by URL* and
 * effectively never revalidate it. A redesign has to ship as `-v2`, otherwise every link already
 * shared keeps showing the old card forever.
 *
 * Absolute and hardcoded to prod (like PNG_LOGO above) because crawlers resolve it from wherever
 * the page is served — a preview deployment linking to its own ephemeral URL would rot.
 */
// Note (2026-11-29): the redesign shipped as `-v2` (navy and gold on light grey, the current home headline). The
// `-v1` file stays in the bucket and in the build for links already shared.
// Note (2026-12-12): `-v3`, and the three space cards one version up as well: the line under the
// headline says "Profiles a page long" and "no paywall". The earlier files stay, as `-v1` does.
// Note (2026-12-24): `-v4`, the default card alone: its headline is the home page's new one, "where
// nobody profits while you look". The space cards keep their own headlines and their files.
export const OG_CARD = {
  url: 'https://www.compassmeet.com/images/og-card-v4.jpg',
  type: 'image/jpeg',
  width: '1200',
  height: '630',
  // What the card says, word for word.
  // alt: 'Compass: Find a partner and close friends who say what they want. Profiles a page long. First messages of a paragraph. Free, no ads, no paywall.',
  alt: 'Compass: Find a partner and close friends where nobody profits while you look. Profiles a page long. First messages of a paragraph. Free, no ads, no paywall.',
  // alt: "Compass: Don't Swipe. Search. Find your people based on your values and interests.",
}

export type OgCard = typeof OG_CARD

/**
 * The cards of the space pages, `/vegan`, `/impact` and `/covid-conscious`, by space slug: the same
 * design as OG_CARD with the space's own headline (media-creator `OgCardVegan`, `OgCardImpact`,
 * `OgCardCovidConscious`). Same hosting and same versioning rule: a redesign ships under the next
 * `-vN`.
 */
export const OG_SPACE_CARDS: Record<SpaceSlug, OgCard> = {
  vegan: {
    ...OG_CARD,
    url: 'https://www.compassmeet.com/images/og-card-vegan-v2.jpg',
    alt: "Compass: Find a partner and close friends who can't ignore the suffering of animals. Everyone is vegan. Profiles a page long. Free, no ads, no paywall.",
  },
  impact: {
    ...OG_CARD,
    // v2 since 2026-12-07: the headline went from "who do good" to the page's "who take doing good
    // seriously". The v1 file stays in the bucket and in the build for links already shared.
    url: 'https://www.compassmeet.com/images/og-card-impact-v3.jpg',
    alt: 'Compass: Find a partner and close friends who take doing good seriously. They dedicate their lives to others. Profiles a page long. Free, no ads, no paywall.',
  },
  // No card of its own yet: a link to `/covid-conscious` previews with the general card until
  // media-creator has an `OgCardCovidConscious` and its file is hosted. Give it its own `url` and
  // `alt` then (the page's headline: "who still take COVID seriously").
  // Note (2026-12-10): it has its own now, below.
  // 'covid-conscious': OG_CARD,
  'covid-conscious': {
    ...OG_CARD,
    url: 'https://www.compassmeet.com/images/og-card-covid-conscious-v2.jpg',
    alt: 'Compass: Find a partner and close friends who still take COVID seriously. Everyone here takes precautions against COVID. Profiles a page long. Free, no ads, no paywall.',
  },
}

// console.log('IS_LOCAL_ANDROID', IS_LOCAL_ANDROID)
