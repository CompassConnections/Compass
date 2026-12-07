import {ChatMessage} from 'common/chat-message'
import {PrivateMessageChannel} from 'common/supabase/private-messages'
import {millisToTs, tsToMillis} from 'common/supabase/utils'
import {orderBy, uniq, uniqBy} from 'lodash'
import {usePathname} from 'next/navigation'
import {useCallback, useEffect} from 'react'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {useApiSubscription} from 'web/hooks/use-api-subscription'
import {useIsPageVisible} from 'web/hooks/use-page-visible'
import {usePersistentInMemoryState} from 'web/hooks/use-persistent-in-memory-state'
import {usePersistentLocalState} from 'web/hooks/use-persistent-local-state'
import {usePrivateUser} from 'web/hooks/use-user'
import {api} from 'web/lib/api'
import {addChannelSeenTimes, useChannelSeenTimes} from 'web/lib/channel-seen-times'
import {track} from 'web/lib/service/analytics'
import {mergeRefreshedMessages} from 'web/lib/supabase/chat-messages'
import {getSortedChatMessageChannels, getTotalChatMessages} from 'web/lib/supabase/private-messages'

// How many chat channels the messages page and the unread badge pull at once. The underlying query
// computes every one of the user's channels either way — the limit only trims the tail — so this is
// bounded by what the client can render and store, not by DB cost. Anything beyond this wants real
// keyset paging (a cursor on last_updated_time pushed into the query's CTE), not a bigger number.
export const MAX_CHAT_CHANNELS = 500

export function usePrivateMessages(channelId: number, limit: number, userId: string) {
  // console.debug('getWebsocketUrl', getWebsocketUrl())
  const key = `private-messages-${channelId}-${limit}-v1`
  const [messages, setMessages] = usePersistentLocalState<ChatMessage[] | undefined>(undefined, key)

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
   */
  const load = useCallback(
    async (props: {id?: number; beforeId?: number; opening?: boolean}) => {
      const {id, beforeId, opening} = props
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
        setMessages((prevMessages) =>
          mergeRefreshedMessages(opening ? undefined : prevMessages, newMessages, limit),
        )
      }
      return newMessages.length
    },
    [channelId, limit],
  )
  const fetchMessages = useCallback(
    (id?: number, beforeId?: number) => load({id, beforeId}),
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
    onReconnect: () => fetchMessages(),
  })

  return {messages, fetchMessages, setMessages}
}

export const useUnseenPrivateMessageChannels = (ignorePageSeenTime: boolean, enabled = true) => {
  const pathName = usePathname()
  const isPageVisible = useIsPageVisible()
  const lastSeenMessagesPageTime = useLastSeenMessagesPageTime() // ms for now
  // Kept on the device and shared by every caller (lib/channel-seen-times.ts), so the inbox knows
  // which rows are unread as it draws them, before the answer below is in. Under the signed-in
  // member's own id, whoever a page is being viewed as: the times asked for are always theirs.
  const userId = usePrivateUser()?.id
  const lastSeenChatTimeByChannelId = useChannelSeenTimes(userId)

  const {data, refresh} = useAPIGetter(
    'get-channel-memberships',
    enabled
      ? {
          lastUpdatedTime: ignorePageSeenTime
            ? new Date(0).toISOString()
            : millisToTs(lastSeenMessagesPageTime),
          limit: MAX_CHAT_CHANNELS,
        }
      : undefined,
    ['lastUpdatedTime'],
  )
  const {channels} = data ?? {
    channels: [] as PrivateMessageChannel[],
    memberIdsByChannelId: {},
  }

  useEffect(() => {
    refresh()
  }, [pathName])

  const fetchLastSeenTimesPerChannel = async (forChannelIds: number[]) => {
    if (!forChannelIds.length || !userId) return
    const seenTimes = await api('get-channel-seen-time', {
      channelIds: forChannelIds,
    })
    addChannelSeenTimes(userId, seenTimes)
  }

  // Re-read the seen times on every fetch of the channels, not only when their count changes: a new
  // message in a channel that is already listed leaves the count alone, and so does reading a chat —
  // keyed on the count, either would leave a stale seen time and a wrong unread state.
  useEffect(() => {
    const newMessageRows = channels
      .filter(
        (m) => ignorePageSeenTime || tsToMillis(m.last_updated_time) > lastSeenMessagesPageTime,
      )
      .map((m) => m.channel_id)
    if (newMessageRows?.length) fetchLastSeenTimesPerChannel(uniq(newMessageRows))
  }, [data])

  useEffect(() => {
    if (
      !lastSeenChatTimeByChannelId ||
      channels.some((c) => lastSeenChatTimeByChannelId[c.channel_id] === undefined)
    ) {
      fetchLastSeenTimesPerChannel(channels.map((c) => c.channel_id))
    }
  }, [channels?.length])

  if (!lastSeenChatTimeByChannelId)
    return {unseenChannels: [], lastSeenChatTimeByChannelId: {}, refresh}
  const unseenChannels = channels.filter((channel) => {
    const channelId = channel.channel_id
    const notifyAfterTime = new Date(
      channels?.find((m) => m.channel_id === channelId)?.notify_after_time ?? '0',
    )

    const lastSeenTime = lastSeenChatTimeByChannelId[channelId]
    const lastSeenChatTime = notifyAfterTime > lastSeenTime ? notifyAfterTime : lastSeenTime
    return (
      new Date(channel.last_updated_time) > lastSeenChatTime &&
      (ignorePageSeenTime || tsToMillis(channel.last_updated_time) > lastSeenMessagesPageTime) &&
      // The open chat is being read, unless its tab is in the background — then a new message in it
      // still counts, so the tab title can flag it.
      !(isPageVisible && pathName?.endsWith(`/messages/${channelId}`))
    )
  })
  return {unseenChannels, lastSeenChatTimeByChannelId, refresh}
}

const useLastSeenMessagesPageTime = () => {
  const pathname = usePathname()
  const isVisible = useIsPageVisible()

  const [lastSeenMessagesPageTime, setLastSeenMessagesPageTime] = usePersistentLocalState(
    0,
    'last-seen-private-messages-page',
  )
  const [unloadingPage, setUnloadingPage] = usePersistentInMemoryState(
    '',
    'unloading-page-private-messages-page',
  )
  useEffect(() => {
    if (pathname === '/messages' || unloadingPage === '/messages') {
      setLastSeenMessagesPageTime(Date.now())
      track('view messages page')
    }
    setUnloadingPage(pathname)
  }, [pathname, isVisible])

  return lastSeenMessagesPageTime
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
