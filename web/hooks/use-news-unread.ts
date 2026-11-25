import {useEffect, useState} from 'react'
import {safeLocalStorage} from 'web/lib/util/local'

// Set at build time from CHANGELOG.md (web/next.config.ts).
const LATEST_RELEASE = process.env.NEXT_PUBLIC_LATEST_RELEASE
const KEY = 'news-last-read-v1'

// Every mounted copy of the hook (the sidebar, the /news page) hears about a read at once.
const listeners = new Set<() => void>()

/**
 * Whether a release came out since this browser last opened /news, for the dot on "What's new".
 *
 * The first time a browser is seen, the current release is recorded as read without showing anything:
 * a dot for a newcomer would point at changes to an app they have never used. From then on the dot
 * appears when a newer release ships, and opening /news (`markRead`) clears it.
 */
export function useNewsUnread() {
  const [unread, setUnread] = useState(false)

  useEffect(() => {
    if (!LATEST_RELEASE || !safeLocalStorage) return
    const sync = () => {
      const lastRead = safeLocalStorage?.getItem(KEY)
      if (!lastRead) safeLocalStorage?.setItem(KEY, LATEST_RELEASE)
      setUnread(!!lastRead && lastRead !== LATEST_RELEASE)
    }
    sync()
    listeners.add(sync)
    return () => {
      listeners.delete(sync)
    }
  }, [])

  const markRead = () => {
    if (!LATEST_RELEASE || !safeLocalStorage) return
    safeLocalStorage.setItem(KEY, LATEST_RELEASE)
    listeners.forEach((listener) => listener())
  }

  return {unread, markRead}
}
