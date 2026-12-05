/**
 * Whether the page the app is showing is the page its address asks for. Used in the native shells
 * only, to tell "this app has no such page" apart from a page that exists (docs/app-updates.md).
 *
 * The shells serve the static export from the device, and neither has a 404 for an address the
 * export lacks: Android's local server answers every path without an extension with `index.html`,
 * and iOS's `NextExportRouter` does the same once it finds no file and no bracketed template. Next
 * then renders the home page under the unknown address. A path from a newer release (a push or a
 * link to a page added since this build) therefore showed the home page, or, for a single segment,
 * the `[username]` page looking for a member of that name.
 *
 * Page names are Next's, as `__BUILD_MANIFEST.sortedPages` lists them: `/`, `/about`,
 * `/blog/[slug]`, `/[username]`, and the catch-alls `[...x]` and `[[...x]]`.
 */

import {type AppRoutes} from 'common/app-routes'
import {compareVersions} from 'common/app-version'

const segmentsOf = (path: string) => path.split('/').filter(Boolean)

/** The path of an address: no query, no hash, no trailing slash or `.html`, decoded. */
export const pathOfAddress = (address: string) => {
  let path = address.split(/[?#]/)[0] || '/'
  try {
    path = decodeURI(path)
  } catch {
    // A malformed escape: compare it as it is.
  }
  path = path.replace(/\/index\.html$/, '/').replace(/\.html$/, '')
  if (path.length > 1) path = path.replace(/\/+$/, '')
  return path || '/'
}

/** Whether `path` is an address the page `page` serves. */
export const matchesPage = (path: string, page: string) => {
  const parts = segmentsOf(pathOfAddress(path))
  const pattern = segmentsOf(page)
  for (let i = 0; i < pattern.length; i++) {
    const segment = pattern[i]
    // Optional catch-all: whatever is left, even nothing.
    if (segment.startsWith('[[...')) return true
    // Catch-all: at least one more segment.
    if (segment.startsWith('[...')) return parts.length > i
    if (i >= parts.length) return false
    if (segment.startsWith('[') && segment.endsWith(']')) continue
    if (segment !== parts[i]) return false
  }
  return parts.length === pattern.length
}

/** Pages a member can be sent to: not Next's own `_app`/`_error`, nor API routes. */
export const isRoutable = (page: string) => !page.startsWith('/_') && !/^\/api(\/|$)/.test(page)

/** Whether a page of this build serves `path`; undefined when it cannot tell (no page list). */
export const isKnownRoute = (path: string, pages: unknown): boolean | undefined => {
  if (!Array.isArray(pages) || pages.length === 0) return undefined
  return pages.some(
    (page) => typeof page === 'string' && isRoutable(page) && matchesPage(path, page),
  )
}

/**
 * True when the page shown (`renderedPage`, the router's `pathname`) does not serve `path`, and no
 * page of this build does either: the address belongs to a page this app does not have. False
 * whenever it cannot tell, such as without the page list, so the app is never worse than before.
 */
export const isUnknownRoute = (path: string, renderedPage: string, pages: unknown): boolean =>
  !matchesPage(path, renderedPage) && isKnownRoute(path, pages) === false

// How loosely a segment of a page name matches: a literal, `[x]`, `[...x]`, `[[...x]]`.
const segmentRank = (segment: string | undefined) => {
  if (!segment?.startsWith('[')) return 0
  if (segment.startsWith('[[...')) return 3
  return segment.startsWith('[...') ? 2 : 1
}

/**
 * The page among `pages` that Next shows for `path`, or undefined when none serves it. Where several
 * match, the first segment that differs decides, as in Next: a literal wins over `[x]`, which wins
 * over a catch-all. `/vegan` is the page `/vegan` where there is one, and `/[username]` otherwise.
 */
export const resolvePage = (path: string, pages: string[]): string | undefined => {
  let best: string | undefined
  for (const page of pages) {
    if (!isRoutable(page) || !matchesPage(path, page)) continue
    if (best === undefined || isMoreSpecific(page, best)) best = page
  }
  return best
}

const isMoreSpecific = (page: string, other: string) => {
  const a = segmentsOf(page)
  const b = segmentsOf(other)
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const difference = segmentRank(a[i]) - segmentRank(b[i])
    if (difference !== 0) return difference < 0
  }
  return false
}

/**
 * Whether an app at `currentVersion` has to update to see `path`: the store's `latest` version
 * shows a page for it, and that page was added after `currentVersion`. `routes` are the pages the
 * API lists, each with the version it first shipped in (common/src/app-routes.ts).
 *
 * This is what tells a page from a newer release apart from a dead address. `/forum/12` in an app
 * from before the forum is true. A mistyped address no version serves is false, and so is
 * `/someone` for a deleted member: the newest release shows `/[username]` for it, which this app
 * already has, so updating would change nothing. A page on `main` that no store offers yet is false
 * as well, since there is nothing to install.
 *
 * False whenever it cannot tell (no list, a version it cannot read): the not-found wording is the
 * safe one.
 */
export const isRouteFromNewerRelease = (
  path: string,
  routes: AppRoutes | undefined,
  currentVersion: unknown,
  latest: unknown,
): boolean => {
  if (!routes) return false
  // Not above `latest`: 0 or -1, and never undefined.
  const released = Object.keys(routes).filter((page) => {
    const order = compareVersions(routes[page], latest)
    return order === 0 || order === -1
  })
  const page = resolvePage(path, released)
  return page !== undefined && compareVersions(currentVersion, routes[page]) === -1
}
