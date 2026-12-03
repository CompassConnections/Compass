import {flatMap, isEmpty, keys, mapValues, min, omit, pickBy, values} from 'lodash'
import {useCallback, useEffect, useMemo, useState} from 'react'
import {useApiSubscription} from 'web/hooks/use-api-subscription'

// While someone types, their composer pings every few seconds (`TYPING_PING_INTERVAL_MS` in
// `use-typing-indicator.ts`), and the other side keeps showing the indicator this long after the
// last ping. A bit more than one interval so a ping arriving late doesn't make it flicker off and on.
export const TYPING_EXPIRY_MS = 5000

/**
 * Who is typing to `userId` right now, by conversation: channel id -> the ids of its members with a
 * message on its way. One subscription covers every conversation, since the pings of all of them
 * come on the member's own typing topic; the conversation page reads its own channel from it
 * (`useTypingIndicator`) and the inbox reads all of them.
 *
 * Someone stops counting `TYPING_EXPIRY_MS` after their last ping, or at once when `stopTyping` is
 * called for them, which is what a reader does when their message arrives.
 */
export function useTypingByChannel(userId: string | undefined) {
  // Channel id -> user id -> when their indicator lapses.
  const [typingUntil, setTypingUntil] = useState<Record<number, Record<string, number>>>({})

  useApiSubscription({
    topics: [`private-user-messages/${userId}/typing`],
    enabled: !!userId,
    onBroadcast: ({data}) => {
      const {channelId, userId: typingUserId} = data
      if (typeof channelId !== 'number' || typeof typingUserId !== 'string') return
      setTypingUntil((prev) => ({
        ...prev,
        [channelId]: {...prev[channelId], [typingUserId]: Date.now() + TYPING_EXPIRY_MS},
      }))
    },
  })

  const stopTyping = useCallback((channelId: number, typingUserId: string) => {
    setTypingUntil((prev) => {
      const users = prev[channelId]
      if (!users || !(typingUserId in users)) return prev
      const rest = omit(users, typingUserId)
      return isEmpty(rest) ? omit(prev, channelId) : {...prev, [channelId]: rest}
    })
  }, [])

  // Drop whoever has gone quiet.
  useEffect(() => {
    const next = min(flatMap(values(typingUntil), values))
    if (next === undefined) return
    const timeout = setTimeout(
      () => {
        const now = Date.now()
        setTypingUntil((prev) =>
          pickBy(
            mapValues(prev, (users) => pickBy(users, (until) => until > now)),
            (users) => !isEmpty(users),
          ),
        )
      },
      Math.max(0, next - Date.now()),
    )
    return () => clearTimeout(timeout)
  }, [typingUntil])

  const typingByChannel: Record<number, string[]> = useMemo(
    () => mapValues(typingUntil, keys),
    [typingUntil],
  )
  return {typingByChannel, stopTyping}
}
