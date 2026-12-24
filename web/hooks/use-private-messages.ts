import {ChatMessage} from 'common/chat-message'
import {PrivateMessageChannel} from 'common/supabase/private-messages'
import {difference, maxBy, orderBy, uniqBy} from 'lodash'
import {usePathname} from 'next/navigation'
import {useCallback, useEffect, useRef} from 'react'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {useApiSubscription} from 'web/hooks/use-api-subscription'
import {useEvent} from 'web/hooks/use-event'
import {useIsPageVisible} from 'web/hooks/use-page-visible'
import {usePersistentLocalState} from 'web/hooks/use-persistent-local-state'
import {usePrivateUser} from 'web/hooks/use-user'
import {api} from 'web/lib/api'
import {
  addChannelSeenTimes,
  isUnread,
  needsSeenTime,
  NEVER_SEEN,
  useChannelSeenTimes,
} from 'web/lib/channel-seen-times'
import {hasPendingOpener} from 'web/lib/pending-openers'
import {mergeRefreshedMessages} from 'web/lib/supabase/chat-messages'
import {getSortedChatMessageChannels, getTotalChatMessages} from 'web/lib/supabase/private-messages'

// How many chat channels the messages page and the unread badge pull at once. The underlying query
// computes every one of the user's channels either way — the limit only trims the tail — so this is
// bounded by what the client can render and store, not by DB cost. Anything beyond this wants real
// keyset paging (a cursor on last_updated_time pushed into the query's CTE), not a bigger number.
export const MAX_CHAT_CHANNELS = 500

// How long the list of channels behind the unread badge is trusted between two pages.
const REFRESH_ON_NAVIGATION_MS = 60_000

export function usePrivateMessages(channelId: number, limit: number, userId: string) {
  // console.debug('getWebsocketUrl', getWebsocketUrl())
  const key = `private-messages-${channelId}-${limit}-v1`
  const [messages, setMessages] = usePersistentLocalState<ChatMessage[] | undefined>(undefined, key)

  // Messages that came while the conversation was open, by id, with the time each was first seen here:
  // their bubbles grow in (`TranscriptMessage.enteredAt`). Not those that were waiting when it was
  // opened, nor what a reconnection catches up on: nobody saw those arrive.
  const arrivedAt = useRef(new Map<number, number>()).current

  /**
   * Fetches the newest page, the messages after `id`, or the page before `beforeId`, and merges it
   * into the list. Resolves with how many messages came, which for `beforeId` says whether anything
   * older is left.
   *
   * A refresh of the newest page keeps the older pages loaded by scrolling up
   * (`mergeRefreshedMessages`). With `opening`, the fetch made when the conversation is opened, it
   * replaces what the device had kept instead, so the stored copy cannot hold on to messages
   * deleted since. Decided by the request and not by which answer comes first: two answers can be
   * applied before a render, and the second then starts from the same stored copy as the first
   * (`useStateCheckEquality`).
   *
   * `live` is for a refresh made because something was just written: what it brings is noted in
   * `arrivedAt`.
   */
  const load = useCallback(
    async (props: {id?: number; beforeId?: number; opening?: boolean; live?: boolean}) => {
      const {id, beforeId, opening, live} = props
      const data = {channelId, limit, id, beforeId}
      const newMessages = await api('get-channel-messages', data)
      if (beforeId) {
        setMessages((prevMessages) =>
          orderBy(
            uniqBy([...(prevMessages ?? []), ...newMessages], (m) => m.id),
            'createdTime',
            'desc',
          ),
        )
      } else if (id) {
        setMessages((prevMessages) =>
          orderBy(
            uniqBy([...newMessages, ...(prevMessages && id ? prevMessages : [])], (m) => m.id),
            'createdTime',
            'desc',
          ),
        )
      } else {
        setMessages((prevMessages) => {
          if (live && prevMessages) {
            const newestId = maxBy(prevMessages, (m) => m.id)?.id ?? 0
            newMessages
              .filter((m) => m.id > newestId && !arrivedAt.has(m.id))
              // A first message is already on screen, in the bubble it was reviewed in.
              .filter((m) => !(m.userId === userId && hasPendingOpener(channelId)))
              .forEach((m) => arrivedAt.set(m.id, Date.now()))
          }
          return mergeRefreshedMessages(opening ? undefined : prevMessages, newMessages, limit)
        })
      }
      return newMessages.length
    },
    [channelId, limit, userId],
  )
  const fetchMessages = useCallback(
    (id?: number, beforeId?: number) => load({id, beforeId, live: true}),
    [load],
  )

  useEffect(() => {
    // The stored copy goes back to its newest page at every opening: older pages loaded last time
    // are not shown again, and a refresh that lands beside the opening fetch has no more than a
    // page to carry over.
    setMessages((prevMessages) =>
      prevMessages && prevMessages.length > limit ? prevMessages.slice(0, limit) : prevMessages,
    )
    load({opening: true})
  }, [channelId, limit])

  useApiSubscription({
    topics: ['private-user-messages/' + userId],
    onBroadcast: () => {
      // console.debug('private-user-messages broadcast', channelId)
      fetchMessages()
    },
    onReconnect: () => load({}),
  })

  return {messages, fetchMessages, setMessages, arrivedAt}
}

/**
 * The conversations holding something the member has not read, and the seen times they are worked
 * out from. A conversation stays in until it is opened: the badge on the messages icon used to drop
 * everything older than the last visit to the messages page, so opening the inbox cleared it with
 * the conversations still unread.
 *
 * Muted conversations are left out, and so is the one on screen. Whether a conversation is in the
 * main list of the inbox is not looked at here (`UnseenMessageChannelsProvider` does, for the badge).
 */
export const useUnseenPrivateMessageChannels = (enabled = true) => {
  const pathName = usePathname()
  const isPageVisible = useIsPageVisible()
  // Kept on the device and shared by every caller (lib/channel-seen-times.ts), so the inbox knows
  // which rows are unread as it draws them, before the answer below is in. Under the signed-in
  // member's own id, whoever a page is being viewed as: the times asked for are always theirs.
  const userId = usePrivateUser()?.id
  const lastSeenChatTimeByChannelId = useChannelSeenTimes(userId) ?? {}

  // Every conversation, not only the recent ones: one left unread for a month is still unread. The
  // badge (on every page) and the inbox call this with the same props, so they share one request.
  const {data, refresh: fetchChannels} = useAPIGetter(
    'get-channel-memberships',
    enabled ? {limit: MAX_CHAT_CHANNELS} : undefined,
  )
  const lastRefreshTime = useRef(0)
  const refresh = useEvent(() => {
    lastRefreshTime.current = Date.now()
    return fetchChannels()
  })
  const {channels, memberIdsByChannelId, leftMemberIdsByChannelId} = data ?? {
    channels: [] as PrivateMessageChannel[],
    memberIdsByChannelId: {} as {[channelId: string]: string[]},
    leftMemberIdsByChannelId: {} as {[channelId: string]: string[]},
  }

  // The answer is kept in memory, so the badge is drawn from it on every page without waiting. What
  // changes it reaches the device by itself: a message comes over the socket (the caller refreshes
  // on it, and when the socket comes back), and a conversation read here goes straight into the seen
  // times. Asking again on navigation only catches what neither tells, a conversation read on
  // another device, so not at every page: at most once in a while, and when the inbox is opened.
  useEffect(() => {
    const stale = Date.now() - lastRefreshTime.current > REFRESH_ON_NAVIGATION_MS
    if (stale || pathName === '/messages') refresh()
  }, [pathName])

  const fetchLastSeenTimesPerChannel = async (forChannelIds: number[]) => {
    if (!forChannelIds.length || !userId) return
    const seenTimes = await api('get-channel-seen-time', {
      channelIds: forChannelIds,
    })
    // No row for a conversation asked about: the member never opened it.
    const neverSeen = difference(
      forChannelIds,
      seenTimes.map(([channelId]) => channelId),
    )
    addChannelSeenTimes(userId, [
      ...seenTimes,
      ...neverSeen.map((channelId): [number, Date] => [channelId, NEVER_SEEN]),
    ])
  }

  // Re-read the seen times on every fetch of the channels, not only when their count changes: a new
  // message in a channel that is already listed leaves the count alone, and so does reading a chat —
  // keyed on the count, either would leave a stale seen time and a wrong unread state. Only for the
  // conversations that are not known to be read (`needsSeenTime`): the unread ones, in case they
  // were read on another device, and the ones never asked about.
  useEffect(() => {
    fetchLastSeenTimesPerChannel(
      channels
        .filter((c) =>
          needsSeenTime(c.last_updated_time, lastSeenChatTimeByChannelId[c.channel_id]),
        )
        .map((c) => c.channel_id),
    )
  }, [data, userId])

  const unseenChannels = channels.filter((channel) => {
    const channelId = channel.channel_id
    const lastSeenTime = lastSeenChatTimeByChannelId[channelId]
    // Not asked yet.
    if (!lastSeenTime) return false
    // Muted until a time: what came before it does not count.
    const notifyAfterTime = new Date(channel.notify_after_time ?? '0')
    return (
      isUnread(
        channel.last_updated_time,
        notifyAfterTime > lastSeenTime ? notifyAfterTime : lastSeenTime,
      ) &&
      // The open chat is being read, unless its tab is in the background — then a new message in it
      // still counts, so the tab title can flag it.
      !(isPageVisible && pathName?.endsWith(`/messages/${channelId}`))
    )
  })
  return {
    channels,
    unseenChannels,
    lastSeenChatTimeByChannelId,
    memberIdsByChannelId,
    leftMemberIdsByChannelId,
    refresh,
  }
}

export type ChannelMembership = {
  channels: PrivateMessageChannel[]
  memberIdsByChannelId: {[key: string]: string[]}
  // Members who left the chat: still shown in the conversation, but can't be messaged.
  leftMemberIdsByChannelId: {[key: string]: string[]}
}

export const useSortedPrivateMessageMemberships = (
  userId: string | undefined,
  limit: number = MAX_CHAT_CHANNELS,
  forChannelId?: number,
) => {
  const [channelMemberships, setChannelMemberships] = usePersistentLocalState<
    ChannelMembership | undefined
  >(undefined, `private-message-memberships-${userId}-${forChannelId}-v3`)

  // Refetched on demand: a conversation page calls it when the channel changes under it (closed,
  // declined, reopened — docs/closed-conversations.md), so the composer comes and goes live.
  const refresh = useCallback(async () => {
    if (userId) await getSortedChatMessageChannels(limit, forChannelId).then(setChannelMemberships)
  }, [userId, limit, forChannelId])

  useEffect(() => {
    refresh()
  }, [userId, forChannelId])
  return {
    ...(channelMemberships ?? {
      channels: undefined,
      memberIdsByChannelId: undefined,
      leftMemberIdsByChannelId: undefined,
    }),
    refresh,
  }
}

export const useMessagesCount = (isAuthed: boolean | undefined, channelId: number) => {
  const [count, setCount] = usePersistentLocalState<number>(
    0,
    `private-message-count-channel-id-${channelId}`,
  )

  useEffect(() => {
    if (isAuthed) getTotalChatMessages(channelId).then((c) => setCount(c))
  }, [isAuthed])
  return count
}
