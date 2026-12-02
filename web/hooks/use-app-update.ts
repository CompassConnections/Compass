import {App} from '@capacitor/app'
import {Capacitor} from '@capacitor/core'
import {
  type AppPlatform,
  type AppUpdateStatus,
  appUpdateStatus,
  isAppPlatform,
  NO_APP_UPDATE,
  readAppVersionPolicy,
} from 'common/app-version'
import {ANDROID_APP_URL, IOS_APP_URL} from 'common/constants'
import {debug} from 'common/logger'
import {createContext, useContext, useEffect, useState} from 'react'
import {api} from 'web/lib/api'
import {readSimulatedApp} from 'web/lib/app-update-simulation'
import {nativePlatform} from 'web/lib/util/webview'

/**
 * Whether this installed app is too old, a little old, or behind the newest release, against the
 * thresholds the API serves (`app-versions`, common/src/app-version.ts). See docs/app-updates.md.
 *
 * Native shells only: a browser always runs the deployed web build, so it is never gated.
 */
export type AppUpdateState = AppUpdateStatus & {
  platform?: AppPlatform
  /** The version the app reports for itself (`versionName` / `CFBundleShortVersionString`). */
  currentVersion?: string
  /** What the API asks for, kept so the nudge can remember which recommendation it was dismissed for. */
  recommended?: string
}

export const AppUpdateContext = createContext<AppUpdateState>(NO_APP_UPDATE)

/** The state `AppUpdateProvider` (web/components/app-update/app-update-provider.tsx) found. */
export const useAppUpdate = () => useContext(AppUpdateContext)

/** The store page of this app, for the update buttons. */
export const appStoreUrl = (platform: AppPlatform | undefined) =>
  platform === 'ios' ? IOS_APP_URL : ANDROID_APP_URL

// Read by the Android back-button handler in pages/_app.tsx, which is a window listener outside the
// React tree: while the app is blocked, back minimises it rather than navigating behind the screen.
let updateRequired = false
export const isAppUpdateRequired = () => updateRequired

/**
 * Runs the check at start and again whenever the app comes back to the foreground, so a session
 * left open for days still meets a raised minimum.
 *
 * Fails open. Nothing blocks until the API has answered with thresholds this code can read, and a
 * check that fails (no network, an error, a response it does not understand) keeps the last answer
 * rather than inventing one: at start that is "no update needed".
 */
export function useAppUpdateCheck(): AppUpdateState {
  const [state, setState] = useState<AppUpdateState>(NO_APP_UPDATE)

  useEffect(() => {
    // `?simulateApp=android@1.0.0` under `next dev` only; undefined in every production build.
    const simulated = readSimulatedApp()
    if (!simulated && !Capacitor.isNativePlatform()) return
    const platform = simulated?.platform ?? nativePlatform()
    if (!isAppPlatform(platform)) return

    let cancelled = false
    // The installed version cannot change while this code runs; an update restarts the app.
    let currentVersion: Promise<string | undefined> | undefined

    const check = async () => {
      try {
        currentVersion ??= simulated
          ? Promise.resolve(simulated.version)
          : App.getInfo()
              .then((info) => info?.version)
              .catch((e) => {
                debug('app update: no app info', e)
                return undefined
              })
        const [version, response] = await Promise.all([currentVersion, api('app-versions', {})])
        const policy = readAppVersionPolicy(response, platform)
        if (!policy) {
          debug('app update: unreadable response', response)
          return
        }
        const status = appUpdateStatus(version, policy)
        debug('app update:', {platform, version, policy, status})
        if (!cancelled) {
          setState({...status, platform, currentVersion: version, recommended: policy.recommended})
        }
      } catch (e) {
        debug('app update: check failed', e)
      }
    }

    check()
    const listener = App.addListener('resume', () => {
      check()
    })
    return () => {
      cancelled = true
      listener.then((l) => l.remove()).catch(() => {})
    }
  }, [])

  useEffect(() => {
    updateRequired = state.gate === 'required'
  }, [state.gate])

  return state
}
