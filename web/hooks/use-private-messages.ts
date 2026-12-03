import {ChatMessage} from 'common/chat-message'
import {PrivateMessageChannel} from 'common/supabase/private-messages'
import {millisToTs, tsToMillis} from 'common/supabase/utils'
import {orderBy, uniq, uniqBy} from 'lodash'
import {usePathname} from 'next/navigation'
import {useCallback, useEffect, useRef, useState} from 'react'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {useApiSubscription} from 'web/hooks/use-api-subscription'
import {useIsPageVisible} from 'web/hooks/use-page-visible'
import {usePersistentInMemoryState} from 'web/hooks/use-persistent-in-memory-state'
import {usePersistentLocalState} from 'web/hooks/use-persistent-local-state'
import {api} from 'web/lib/api'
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

  // Whether the newest page has been fetched since this conversation was opened. The first fetch
  // replaces what the device had kept, older pages included, so the stored copy goes back to one
  // page at every opening and cannot hold on to messages deleted since. Later ones keep the older
  // pages loaded by scrolling up (`mergeRefreshedMessages`).
  const fetchedOnce = useRef(false)

  /**
   * Fetches the newest page, the messages after `id`, or the page before `beforeId`, and merges it
   * into the list. Resolves with how many messages came, which for `beforeId` says whether anything
   * older is left.
   */
  const fetchMessages = useCallback(
    async (id?: number, beforeId?: number) => {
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
        const keepOlderPages = fetchedOnce.current
        fetchedOnce.current = true
        setMessages((prevMessages) =>
          mergeRefreshedMessages(keepOlderPages ? prevMessages : undefined, newMessages, limit),
        )
      }
      return newMessages.length
    },
    [channelId, limit],
  )

  useEffect(() => {
    fetchedOnce.current = false
    fetchMessages()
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
  const [lastSeenChatTimeByChannelId, setLastSeenChatTimeByChannelId] = useState<
    Record<number, Date> | undefined
  >(undefined)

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
    if (!forChannelIds.length) return
    const seenTimes = await api('get-channel-seen-time', {
      channelIds: forChannelIds,
    })
    setLastSeenChatTimeByChannelId((prevState) => {
      const newState = {...(prevState ?? {})}
      seenTimes.forEach(([channelId, time]) => {
        newState[channelId] = time
      })
      return newState
    })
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
