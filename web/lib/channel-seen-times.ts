import {safeJsonParse} from 'common/util/json'
import {isEqual, mapValues, pickBy} from 'lodash'
import {useSyncExternalStore} from 'react'
import {safeLocalStorage} from 'web/lib/util/local'

/**
 * When the member last read each of their conversations, by channel id: what the inbox compares a
 * conversation's last message with to call it unread.
 *
 * The times come from `get-channel-seen-time`, which is asked only once the list of channels is in,
 * so two round-trips after the page opens. The inbox draws its rows at once from what the device
 * kept (`useSortedPrivateMessageMemberships`, `useLastPrivateMessages`), and without the seen times
 * kept beside them every row showed as read for that second. Hence this copy: in memory, so the
 * unread badge and the inbox share one, and in localStorage, so it is there when the app starts.
 *
 * Its own store rather than `usePersistentLocalState`: that hook gives each component its own state
 * and writes the whole of it back, so the badge (mounted on every page) and the inbox would
 * overwrite each other, and the conversation page, which holds neither, could not write at all.
 *
 * Per member: localStorage is wiped at sign-out, the memory of this module is not, and two accounts
 * used on one device can share a conversation.
 */
export type ChannelSeenTimes = Record<number, Date>

// undefined for a member whose times were never fetched on this device.
const store: Record<string, ChannelSeenTimes | undefined> = {}
const listeners = new Set<() => void>()

const storageKey = (userId: string) => `private-message-seen-times-${userId}-v1`

/** What is held for a member, read from localStorage the first time it is asked for. */
export const getChannelSeenTimes = (userId: string) => {
  if (!(userId in store)) {
    const stored = safeJsonParse(safeLocalStorage?.getItem(storageKey(userId)))
    store[userId] =
      stored && typeof stored === 'object'
        ? // localStorage holds strings: back to Date, and anything that is not one is dropped.
          pickBy(
            mapValues(stored as Record<number, string>, (time) => new Date(time)),
            (time) => !isNaN(time.getTime()),
          )
        : undefined
  }
  return store[userId]
}

/**
 * The later of the two times for each channel. A seen time only moves forward on the server (a row
 * is added at each reading, the latest counts), so an answer older than what is held is one that
 * left before the reading it misses was stored, and must not undo it.
 */
export const mergeSeenTimes = (
  known: ChannelSeenTimes | undefined,
  times: [channelId: number, time: Date][],
): ChannelSeenTimes => {
  const merged = {...known}
  times.forEach(([channelId, time]) => {
    const knownTime = merged[channelId]
    if (!knownTime || time > knownTime) merged[channelId] = time
  })
  return merged
}

/**
 * Takes in seen times: the answer of `get-channel-seen-time`, or a conversation read on this device.
 *
 * For the second, the time to give is that of the newest message read, not the device's clock: it is
 * a server time like the ones it will be compared with, and never later than the row the server
 * writes for that reading, so keeping the later of the two stays right.
 */
export function addChannelSeenTimes(userId: string, times: [channelId: number, time: Date][]) {
  const known = getChannelSeenTimes(userId)
  const merged = mergeSeenTimes(known, times)
  // An empty answer for a member with nothing kept still counts: the times are now known.
  if (known && isEqual(known, merged)) return
  store[userId] = merged
  safeLocalStorage?.setItem(storageKey(userId), JSON.stringify(merged))
  listeners.forEach((listener) => listener())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** undefined until the times are known: signed out, or never fetched on this device. */
export function useChannelSeenTimes(userId: string | undefined): ChannelSeenTimes | undefined {
  return useSyncExternalStore(
    subscribe,
    () => (userId ? getChannelSeenTimes(userId) : undefined),
    () => undefined,
  )
}
