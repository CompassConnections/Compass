import {compact, pickBy, uniq} from 'lodash'

import {type AppVersions, parseVersion} from './app-version'

/**
 * Every page of the web build, with the app version it first shipped in. See docs/app-updates.md,
 * "Forward compatibility: routes".
 *
 * An installed app that is sent to an address it has no page for (a push or a link about something
 * added since) cannot tell by itself whether a newer version has that page or the address is simply
 * dead. The API serves this list with the version thresholds (`app-versions`), and the app's
 * not-found page says "Update Compass to see this" only for an address that a version the store
 * offers serves with a page added after the installed one (`isRouteFromNewerRelease` in
 * `web/lib/util/known-routes.ts`). Everything else stays "Page not found".
 *
 * Page names are Next's, as in `web/pages`: `/`, `/about`, `/blog/[slug]`, `/[username]`.
 *
 * The list also reserves usernames: no member can take the first segment of a page (`forum`,
 * `settings`), through `RESERVED_PATHS` in `common/src/envs/constants.ts`.
 *
 * **Adding a page**: add it here with the version in the root `package.json`, which on `main` is
 * the next, unreleased version (docs/releases.md). The one exception is a page added after a
 * release was built and before `yarn bump` opened the next version: it ships in the version after.
 * **Removing a page**: remove its line, and add its name to `RESERVED_NAMES` in
 * `common/src/envs/constants.ts` unless a member may now take it as a username (old links to the
 * page would then open that member's profile). `web/tests/unit/app-routes.test.ts` fails when this
 * list and `web/pages` disagree.
 *
 * Versions up to 2.0.0 were read off the release tags: the first tag whose tree has the page. No
 * tag exists between 1.15.0 and 1.44.0, so a page from that stretch says 1.44.0. They only matter
 * as "before 2.1.0", the first build that reads this list.
 */
export type AppRoutes = Record<string, string>

export const APP_ROUTES: AppRoutes = {
  '/': '1.1.0',
  '/404': '1.1.0',
  '/[username]': '1.1.0',
  '/about': '1.1.0',
  '/admin': '1.15.0',
  '/admin/assistant': '2.4.0',
  '/admin/blog': '1.44.0',
  '/admin/compatibility': '1.47.0',
  '/admin/compatibility-questions': '1.45.0',
  '/admin/contact': '2.1.0',
  '/admin/deleted-accounts': '2.5.0',
  '/admin/donations': '1.47.0',
  '/admin/expenses': '2.0.0',
  '/admin/journeys': '1.1.0',
  '/admin/member-value': '1.47.0',
  '/admin/options': '1.44.0',
  '/admin/outreach': '1.15.0',
  '/admin/places': '2.1.0',
  '/admin/reports': '2.1.0',
  '/admin/spaces': '2.0.0',
  '/admin/spotlights': '1.15.0',
  '/admin/testimonials': '1.15.0',
  '/alerts/[id]': '1.15.0',
  '/blog': '1.44.0',
  '/blog/[slug]': '1.44.0',
  '/careers': '1.48.0',
  '/compatibility': '1.7.0',
  '/compatibility-score': '1.47.0',
  '/constellation': '1.44.0',
  '/constitution': '1.1.0',
  '/contact': '1.4.0',
  '/contribute': '2.0.0',
  '/covid-conscious': '2.2.0',
  '/covid-conscious/home': '2.2.0',
  '/delete-account': '1.6.0',
  '/delete-unfinished-signup': '1.44.0',
  '/donate': '1.5.0',
  '/download': '1.44.0',
  '/elsewhere': '2.3.0',
  '/events': '1.10.0',
  '/faq': '1.1.1',
  '/financials': '1.1.1',
  '/flyer': '2.4.0',
  '/forum': '2.1.0',
  '/forum/[id]': '2.1.0',
  '/help': '1.5.0',
  '/home': '1.6.0',
  '/how-it-works': '2.0.0',
  '/impact': '2.0.0',
  '/impact/home': '2.0.0',
  '/leaderboard': '1.45.0',
  '/loading': '1.4.0',
  '/members': '1.1.1',
  '/messages': '1.1.0',
  '/messages/[channelId]': '1.1.0',
  '/news': '1.6.0',
  '/notifications': '1.1.0',
  '/onboarding': '1.10.0',
  '/onboarding/soft-gate': '1.10.0',
  '/organization': '1.3.0',
  '/press': '1.9.0',
  '/privacy': '1.1.0',
  '/profile': '1.1.0',
  '/referrals': '1.1.0',
  '/register': '1.1.0',
  '/safety': '1.44.0',
  '/security': '1.5.0',
  '/sentry-example-page': '1.11.0',
  '/settings': '1.6.0',
  '/signin': '1.1.0',
  '/signup': '1.1.0',
  '/spaces': '2.0.0',
  '/stats': '1.4.0',
  '/support': '1.1.2',
  '/terms': '1.1.0',
  '/testimonials': '1.15.0',
  '/tips-bio': '1.2.0',
  '/values': '1.47.0',
  '/vegan': '2.0.0',
  '/vegan/home': '2.0.0',
  '/verify-photo': '2.4.0',
  '/vote': '1.4.0',
  '/vote/[id]': '1.15.0',
  '/whack-a-bug': '1.12.0',
  '/your-draft': '2.4.0',
}

/**
 * The first segment of every page that starts with a literal one: `about`, `blog`, `forum`. A
 * member with such a username would have a profile address (`/forum`) that the page takes, so
 * `RESERVED_PATHS` (common/src/envs/constants.ts) refuses them all.
 */
export const topLevelPageNames = (routes: AppRoutes) =>
  uniq(compact(Object.keys(routes).map((page) => page.split('/')[1]))).filter(
    (segment) => !segment.startsWith('['),
  )

/** What `app-versions` answers: the thresholds per platform, and the pages. */
export type AppVersionsResponse = AppVersions & {routes: AppRoutes}

/**
 * Reads the pages out of an `app-versions` response, as leniently as `readAppVersionPolicy` reads
 * the thresholds: an entry that is not a page name with a version is dropped, and a response
 * without the list (an API older than this code) is undefined, which the app reads as "cannot
 * tell" and so as "Page not found".
 */
export const readAppRoutes = (response: unknown): AppRoutes | undefined => {
  if (!response || typeof response !== 'object') return undefined
  const routes = (response as Record<string, unknown>).routes
  if (!routes || typeof routes !== 'object' || Array.isArray(routes)) return undefined
  return pickBy(
    routes as Record<string, unknown>,
    (version, page) => page.startsWith('/') && !!parseVersion(version),
  ) as AppRoutes
}
