import {DevicePhoneMobileIcon} from '@heroicons/react/24/outline'
import {
  ANDROID_APK_URL,
  ANDROID_APP_URL,
  IOS_APP_URL,
  IS_ANDROID_APK_PUBLISHED,
  IS_IOS_APP_PUBLISHED,
} from 'common/constants'
import {useEffect, useState} from 'react'
import {FaApple, FaGooglePlay} from 'react-icons/fa'
import {DeviceOS, deviceOS} from 'web/lib/util/webview'

/** The canonical "get the app" URL. What QR codes, emails and printed material should point at. */
export const DOWNLOAD_PAGE = '/download'

export type AppStore = 'ios' | 'android'

export type AppDownload = {
  /** `'unknown'` until the first effect runs — see the SSG note on `useAppDownload`. */
  device: DeviceOS | 'unknown'
  /** The store we can send this device straight to, or null if there isn't one to send it to. */
  store: AppStore | null
  /** Where a single "get the app" control should go. */
  href: string
  /**
   * Translation key and English fallback for that control's label.
   *
   * Kept short — the sidebar rail truncates, and "Get it on Google Play" lost its last word there.
   * The store icon sitting next to it already carries the "get the app" half of the sentence. The
   * full vendor lockups ("Get it on Google Play", "Download on the App Store") still appear where
   * there is room for them, in `StoreBadge` on `/download`.
   */
  key: string
  label: string
  icon: React.ComponentType<{className?: string}>
  /**
   * The APK on GitHub Releases, as a quiet second option under the Play badge for Android phones
   * without Play (docs/apk-distribution.md). Offered wherever the Android badge is shown (an Android
   * phone, or a desktop and the prerender, which show both platforms), never to iOS, and only once
   * `IS_ANDROID_APK_PUBLISHED`. The single sidebar control ignores it: Play stays the one answer.
   */
  apk: string | null
}

/**
 * Resolve a device to the one download control it should be shown.
 *
 * Split out from the hook so the `/download` page can ask the same question about a device that
 * isn't the visitor's — it lays out all three answers side by side, and having the page hand-roll
 * a second copy of the "is the iOS listing live yet" rule is exactly how the two drift apart.
 *
 * Desktop, an unresolved device, and iOS-before-the-App-Store-listing-exists all collapse to the
 * same generic answer, pointing at `/download`. For the first two that's the right destination
 * anyway; for the third it is a fallback that stays honest — `IOS_APP_URL` is a placeholder until
 * App Store Connect assigns the id, and linking an iPhone at a 404 is worse than one extra tap.
 */
export function resolveAppDownload(device: DeviceOS | 'unknown'): AppDownload {
  const apk = IS_ANDROID_APK_PUBLISHED && device !== 'ios' ? ANDROID_APK_URL : null

  if (device === 'android')
    return {
      device,
      store: 'android',
      href: ANDROID_APP_URL,
      key: 'download.cta.android',
      label: 'Google Play',
      icon: FaGooglePlay,
      apk,
    }

  if (device === 'ios' && IS_IOS_APP_PUBLISHED)
    return {
      device,
      store: 'ios',
      href: IOS_APP_URL,
      key: 'download.cta.ios',
      label: 'App Store',
      icon: FaApple,
      apk,
    }

  return {
    device,
    store: null,
    href: DOWNLOAD_PAGE,
    key: 'download.cta.generic',
    label: 'Get the app',
    icon: DevicePhoneMobileIcon,
    apk,
  }
}

/**
 * The download control for whoever is looking at the page right now.
 *
 * Resolved in an effect rather than during render because web is statically exported: the build has
 * no visitor and no `navigator`, so anything read at render time is baked into HTML that is then
 * served to every device. Starting at `'unknown'` means the prerendered markup carries the generic
 * "Get the app" → `/download` variant — which is also the correct no-JS answer — and the label
 * sharpens to the visitor's store on hydration.
 */
export function useAppDownload(): AppDownload {
  const [device, setDevice] = useState<DeviceOS | 'unknown'>('unknown')

  useEffect(() => setDevice(deviceOS()), [])

  return resolveAppDownload(device)
}
