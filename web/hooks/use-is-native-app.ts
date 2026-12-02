import {IS_WEBVIEW} from 'common/hosting/constants'
import {useEffect, useState} from 'react'
import {isNativeApp} from 'web/lib/util/webview'

/**
 * Whether we're inside the native shell, settled in two steps so the server and the first client
 * render agree. `IS_WEBVIEW` is the build-time answer and is what the app's static export is built
 * with, so in production the footer is simply never in the app's markup. `isNativeApp()` is the
 * runtime answer, which additionally covers the dev mode where the shell loads the dev server over
 * the LAN: there the prerendered HTML says "web", and reading Capacitor during render would make the
 * hydration disagree with it. Reading it in an effect instead means that one mode shows the footer
 * for a frame and then drops it, which is the harmless version of the mismatch.
 *
 * Use it for anything rendered differently in the app (the footer, the sidebar's app rows, link
 * targets), instead of calling `isNativeApp()` in a render body. Lifted out of the footer after the
 * sidebar did the latter and failed hydration on every page in dev mode.
 */
export function useIsNativeApp() {
  const [isApp, setIsApp] = useState(IS_WEBVIEW)
  useEffect(() => {
    setIsApp(isNativeApp())
  }, [])
  return isApp
}
