export const MIN_INT = Number.MIN_SAFE_INTEGER
export const MAX_INT = Number.MAX_SAFE_INTEGER

export const supportEmail = 'hello@compassmeet.com'
// export const marketingEmail = 'hello@compassmeet.com'

export const githubRepoSlug = 'CompassConnections/Compass'
export const githubRepo = `https://github.com/${githubRepoSlug}`
export const githubIssues = `${githubRepo}/issues`

// The Stripe payment link behind the Donate button: a one-time gift in dollars whose amount the donor
// chooses, paid by card without an account. `donationUrl` (`common/donations`) fills the amount in.
// Made in the Stripe dashboard on 2026-12-08; `tests/unit/donations.test.ts` checks its shape.
export const stripeDonateLink = 'https://buy.stripe.com/28E3cu40g2ey32kgbla3u00'
export const paypalLink = 'https://www.paypal.com/paypalme/CompassConnections'
export const openCollectiveLink = 'https://opencollective.com/compass-connection'
export const liberapayLink = 'https://liberapay.com/CompassConnections'
export const kofiLink = 'https://ko-fi.com/compassconnections'
export const patreonLink = 'https://patreon.com/CompassMeet'
export const githubSponsorsLink = 'https://github.com/sponsors/CompassConnections'
export const discordLink = 'https://discord.gg/8Vd7jzqjun'
export const stoatLink = 'https://stt.gg/YKQp81yA'
export const redditLink = 'https://www.reddit.com/r/CompassConnect'
export const xLink = 'https://x.com/compassmeet'
export const instagramLink = 'https://www.instagram.com/compassmeet/'
export const mastodonLink = 'https://mastodon.social/@compassmeet'
export const formLink = 'https://forms.gle/tKnXUMAbEreMK6FC6'
export const ANDROID_APP_URL =
  'https://play.google.com/store/apps/details?id=com.compassconnections.app'
/**
 * The Android app as a plain APK, for phones without Google Play or people who would rather not use
 * it. `.github/workflows/cd-android-apk.yml` attaches `compass.apk` to every GitHub release, and
 * GitHub's `latest/download` redirect always serves the newest one. See docs/apk-distribution.md.
 */
export const ANDROID_APK_URL = `${githubRepo}/releases/latest/download/compass.apk`
/**
 * Whether a GitHub release carries a `compass.apk` that works. True since 2026-12-05: release 2.1.0
 * has the file (rebuilt as versionCode 214, without Play's installer check) and it was opened on a
 * phone. While false, nothing links to the APK: `/download` offers Play alone and the update buttons
 * send every Android app to Play. Set it back to false only if the APK has to be withdrawn; the
 * README and the FAQ link to it in plain Markdown and need the same edit. See
 * docs/apk-distribution.md.
 */
export const IS_ANDROID_APK_PUBLISHED = true
/**
 * App Store listing. The numeric id is assigned by App Store Connect when the app record is
 * created — see `docs/ios.md` §7. Left without a country segment on purpose: Apple redirects a
 * bare `/app/…` link to the visitor's own storefront, which is what the localised app wants.
 * Anything linking here should still be gated on `IOS_APP_URL` no longer containing `APPLE_ID`,
 * so the placeholder can never reach a user if this is ever reset.
 */
export const IOS_APP_URL = 'https://apps.apple.com/app/compass-social-connections/id6804429364'
export const IS_IOS_APP_PUBLISHED = !IOS_APP_URL.includes('APPLE_ID')

/**
 * Just the numeric id out of `IOS_APP_URL`, which is the form the Smart App Banner meta tag wants
 * (`web/components/SEO.tsx`). Derived rather than written out a second time so the placeholder can
 * only be replaced in one place — a banner pointing at a stale id advertises somebody else's app,
 * which is exactly what this repo used to do with a leftover from the fork it started as.
 * Undefined until the listing exists; anything using it must handle that.
 */
export const IOS_APP_ID = IS_IOS_APP_PUBLISHED
  ? IOS_APP_URL.split('/id')[1]?.split(/[?#]/)[0]
  : undefined

/**
 * What Compass has cost and what it has been given used to be two hand-typed numbers here
 * (`FINANCIALS`). Since 2026-11-29 no amount is typed in the code: the accounts are the `expenses`
 * and `donations` tables, read through `get-financials` (see `common/src/financials.ts` and
 * docs/money-pages.md).
 */

export const IS_MAINTENANCE = false // set to true to enable the maintenance mode banner

export const MIN_BIO_LENGTH = 500

export const WEB_GOOGLE_CLIENT_ID =
  '253367029065-khkj31qt22l0vc3v754h09vhpg6t33ad.apps.googleusercontent.com'
// export const ANDROID_GOOGLE_CLIENT_ID = '253367029065-s9sr5vqgkhc8f7p5s6ti6a4chqsrqgc4.apps.googleusercontent.com'
export const GOOGLE_CLIENT_ID = WEB_GOOGLE_CLIENT_ID

/**
 * iOS OAuth client from Google Cloud Console (type "iOS", bundle id `com.compassconnections.app`).
 * Unlike Android — where the client is matched by package name + signing fingerprint and never named
 * in code — the iOS Google SDK needs its own client id passed in, plus the *reversed* form of it
 * registered as a `CFBundleURLSchemes` entry in `ios/App/App/Info.plist`. Both must be filled in
 * together; see `docs/ios.md` §4.4.
 *
 * Placeholder until the client is created. `googleNativeLogin` still passes `webClientId`, which is
 * what Firebase verifies the resulting idToken against, so this is only the native half.
 */
export const IOS_GOOGLE_CLIENT_ID =
  '253367029065-0mkes046pjqfn3l5o3lpap1jd3jigmea.apps.googleusercontent.com'
export const HAS_IOS_GOOGLE_CLIENT_ID = !IOS_GOOGLE_CLIENT_ID.startsWith('IOS_GOOGLE_CLIENT_ID')

/**
 * Apple *Services ID* — the identifier for Sign in with Apple on the web, as opposed to the App ID
 * the native iOS flow uses. Created in the Apple Developer portal and pasted into Firebase Console →
 * Authentication → Apple → Services ID; see `docs/ios.md` §5.2.
 *
 * The value is never sent from the client — `signInWithPopup` goes through Firebase's
 * `__/auth/handler`, which holds it server-side. It lives here purely as the build-time signal for
 * `canAppleLogin()`: while it is the placeholder, the browser has no working Apple flow and the
 * button must stay hidden, because rendering it would offer users a route that dead-ends in an
 * `auth/operation-not-allowed`. Filling it in is what turns the web button on.
 *
 * Why this matters beyond parity: an account created with Apple in the iOS app has `apple.com` as
 * its only provider and usually a `@privaterelay.appleid.com` address. Without a browser flow that
 * person cannot sign in on desktop at all, and password reset cannot rescue them — there is no
 * password.
 */
export const APPLE_SERVICES_ID = 'com.compassconnections.web'
export const HAS_APPLE_SERVICES_ID = !APPLE_SERVICES_ID.startsWith('APPLE_SERVICES_ID')

export const defaultLocale = 'en'
export const LOCALES = {
  en: 'English',
  fr: 'Français',
  // es: "Español",
} as const

export const supportedLocales = Object.keys(LOCALES)
export type Locale = (typeof supportedLocales)[number]

/**
 * `locale` when the interface is offered in it, English otherwise.
 *
 * A language can leave `LOCALES` while it is still what a browser's `lang` cookie, a member's record
 * (`private_users.data.locale`) or an installed app sends: German did on 2026-12-19. Every place that
 * turns a locale it did not write into a message file passes it through here, so that those readers
 * get English and nothing looks for a file that is gone.
 */
export const toSupportedLocale = (locale: string | null | undefined): Locale =>
  locale && supportedLocales.includes(locale) ? locale : defaultLocale

//Exported types for test files to use when referencing the keys of the choices objects
export type LocaleTuple = {
  [K in keyof typeof LOCALES]: [K, (typeof LOCALES)[K]]
}[keyof typeof LOCALES]

// The site description: search results, link previews, and the fallback of the home page. Its words
// are those of docs/positioning.md §6 (2026-11-29), shared with the footer and the share messages,
// and its French lives under `home.seo.description.v3`.
// Since 2026-12-12 it says "a page" where it said "long profiles": to someone who has not seen a
// profile, "long" names the effort and not what they get for it. "No investors" left it the same day
// (it meant little outside the project); the home page gives it its reason, in block 4.
export const OG_DESCRIPTION =
  'The free directory to find a life partner and close friends. Members write a page about who they are, and a first message must be a paragraph. No ads.'
