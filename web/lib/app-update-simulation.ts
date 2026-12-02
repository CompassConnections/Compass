import {type AppPlatform, isAppPlatform, parseVersion} from 'common/app-version'
import {IS_WEBVIEW} from 'common/hosting/constants'
import {debug} from 'common/logger'
import {safeLocalStorage} from 'web/lib/util/local'

/**
 * Development only: pretend to be an installed Android or iOS app of a given version, so the update
 * nudge, the "update to continue" screen and the "update to see this" page can be seen in a desktop
 * browser against a local dev server (docs/app-updates.md, "Testing it").
 *
 * Open any page with `?simulateApp=android@1.0.0` (or `ios@...`); the choice is kept in localStorage
 * until `?simulateApp=off`. It replaces only what the check reads about the device (platform and
 * version); the thresholds still come from the API.
 *
 * Inert outside `next dev`: `process.env.NODE_ENV` is inlined at build time, so in `next build`
 * (Vercel, and the static export bundled into the store apps, which also sets `NEXT_PUBLIC_WEBVIEW`)
 * the first line returns and the rest is dead code. A production build cannot be talked into a
 * different version this way, so it cannot loosen the gate.
 */

export const SIMULATED_APP_PARAM = 'simulateApp'
const SIMULATED_APP_KEY = 'dev-simulated-app'

export type SimulatedApp = {platform: AppPlatform; version: string}

/** "android@1.0.0" -> {platform: 'android', version: '1.0.0'}; anything else is undefined. */
export const parseSimulatedApp = (value: unknown): SimulatedApp | undefined => {
  if (typeof value !== 'string') return undefined
  const [platform, version, ...rest] = value.trim().split('@')
  if (rest.length || !isAppPlatform(platform) || !parseVersion(version)) return undefined
  return {platform, version}
}

export function readSimulatedApp(): SimulatedApp | undefined {
  if (process.env.NODE_ENV !== 'development' || IS_WEBVIEW) return undefined
  if (typeof window === 'undefined') return undefined
  try {
    const param = new URLSearchParams(window.location.search).get(SIMULATED_APP_PARAM)
    if (param !== null) {
      if (parseSimulatedApp(param)) safeLocalStorage?.setItem(SIMULATED_APP_KEY, param)
      else safeLocalStorage?.removeItem(SIMULATED_APP_KEY)
    }
    const simulated = parseSimulatedApp(safeLocalStorage?.getItem(SIMULATED_APP_KEY))
    if (simulated) debug('app update: simulating', simulated)
    return simulated
  } catch {
    return undefined
  }
}
