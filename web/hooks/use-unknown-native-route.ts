import {Capacitor} from '@capacitor/core'
import {useRouter} from 'next/router'
import {useEffect, useState} from 'react'
import {isUnknownRoute} from 'web/lib/util/known-routes'

/**
 * True when the native app is showing a page under an address none of its pages serves, which
 * happens when a push, a deep link or a link in a message points at a page added after this build
 * (web/lib/util/known-routes.ts). `pages/_app.tsx` then shows the not-found page instead, and that
 * page asks the member to update when a newer release has the page (`useNeedsUpdateToSee`,
 * docs/app-updates.md).
 *
 * Never in a browser: there the server answers an unknown address with the real 404 page.
 */
export function useUnknownNativeRoute() {
  const router = useRouter()
  const [unknown, setUnknown] = useState(false)

  useEffect(() => {
    if (!Capacitor.isNativePlatform() || !router.isReady) {
      setUnknown(false)
      return
    }
    // The page list of this build, which Next itself loads to resolve client-side navigation.
    const pages = (window as any).__BUILD_MANIFEST?.sortedPages
    setUnknown(isUnknownRoute(router.asPath, router.pathname, pages))
  }, [router.isReady, router.asPath, router.pathname])

  return unknown
}
