import {useEffect} from 'react'
import {holdNativeSplash, releaseNativeSplash} from 'web/lib/native-splash'

/**
 * Keeps the mobile app's opening screen closed while `held` is true: for a page that has nothing but
 * a loading mark to show yet. Does nothing on the website, or once the screen has opened. See
 * `web/lib/native-splash.ts`.
 */
export function useNativeSplashHold(key: string, held: boolean) {
  useEffect(() => {
    if (!held) return
    holdNativeSplash(key)
    return () => releaseNativeSplash(key)
  }, [key, held])
}
