import {useRouter} from 'next/router'
import {useAppUpdate} from 'web/hooks/use-app-update'
import {isRouteFromNewerRelease} from 'web/lib/util/known-routes'

/**
 * On the not-found page: whether the address is a page that a newer version of the app has, so the
 * member should be told to update rather than that the page is missing (docs/app-updates.md).
 *
 * True only in a native app older than its store's latest version, for an address that version
 * serves with a page added after the installed one. The API lists the pages and the version each
 * shipped in (`app-versions`, common/src/app-routes.ts), since the app cannot know what was added
 * after it was built. A dead address, a deleted profile or a missing blog post is false: no update
 * would show it.
 *
 * False in a browser, in an up-to-date app, and until the API has answered: `useAppUpdate` holds
 * nothing before that, so the served HTML and the first render agree.
 */
export function useNeedsUpdateToSee() {
  const router = useRouter()
  const {behindLatest, currentVersion, latest, routes} = useAppUpdate()
  if (!behindLatest) return false
  // The address asked for, not the page shown: `_app.tsx` renders this page under an address the
  // build has no page for, and `/[username]` renders it for a name that is not a member.
  return isRouteFromNewerRelease(router.asPath, routes, currentVersion, latest)
}
