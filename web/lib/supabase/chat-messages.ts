import {type JSONContent} from '@tiptap/core'
import {ChatMessage} from 'common/chat-message'
import {debug, logApiError} from 'common/logger'
import {HOUR_MS, MINUTE_MS} from 'common/util/time'
import dayjs from 'dayjs'
import {forEach, last, minBy, orderBy, uniq, uniqBy} from 'lodash'
import {Dispatch, SetStateAction, useEffect, useMemo, useRef, useState} from 'react'
import {useEvent} from 'web/hooks/use-event'
import {useSafeLayoutEffect} from 'web/hooks/use-safe-layout-effect'

// export const getMessagesKey = (messages: ChatMessage[] | undefined) => {
//   return messages
//     ?.map(m => `${m.id}:${JSON.stringify(m.content)}:${JSON.stringify(m.reactions)}:${JSON.stringify(m.isEdited)}`)
//     .join('|')
// }

export function updateReactionUI(
  message: any,
  user: any,
  reaction: string,
  setMessages?: Dispatch<SetStateAction<ChatMessage[] | undefined>>,
  toDelete?: boolean,
) {
  if (!user) return
  if (!setMessages) return
  setMessages?.((prevMessages) =>
    prevMessages?.map((m) =>
      m.id === message.id && user?.id
        ? {
            ...m,
            reactions: {
              ...m.reactions,
              [reaction]: toDelete
                ? m.reactions?.[reaction]?.filter((id: string) => id !== user.id) || []
                : uniq([...(m.reactions?.[reaction] || []), user.id]),
            },
          }
        : m,
    ),
  )
}

/**
 * A conversation's messages after its newest page was fetched again (a message arrived, the socket
 * reconnected, one was sent), newest first.
 *
 * The fresh page is the truth for the stretch it covers: a message deleted meanwhile is gone from it,
 * an edited one comes back edited. Older pages the reader loaded by scrolling up are kept, so the
 * history they are reading does not vanish under them. A page shorter than `limit` is the whole
 * conversation, and then nothing of `prev` is kept.
 */
export function mergeRefreshedMessages(
  prev: ChatMessage[] | undefined,
  fresh: ChatMessage[],
  limit: number,
): ChatMessage[] {
  const oldestFresh = minBy(fresh, (m) => m.id)
  const olderPages =
    oldestFresh && fresh.length >= limit ? (prev ?? []).filter((m) => m.id < oldestFresh.id) : []
  return orderBy(
    uniqBy([...fresh, ...olderPages], (m) => m.id),
    'createdTime',
    'desc',
  )
}

// How close to the bottom still counts as "at the bottom" (sub-pixel layout, rounding).
const BOTTOM_TOLERANCE_PX = 2
// How far from the top of the list older messages start loading: early enough that they are usually
// there before the reader reaches the top.
const LOAD_OLDER_WITHIN_PX = 1000
// After a request for older messages failed, how long until a scroll may ask again.
const LOAD_OLDER_RETRY_MS = 3000

/**
 * The scrolling of a conversation: it opens at the bottom, follows new messages while the reader is
 * there, and loads older ones as they scroll up.
 *
 * `loadMore` is asked for the page before the oldest message shown whenever the reader moves up to
 * within `LOAD_OLDER_WITHIN_PX` of the top, or makes a scroll gesture there. It resolves with how
 * many messages came. It is read from the scroll position on the list's own events, not from an
 * observed marker inside the list: the list is always mounted, while a marker is only there once
 * messages are, and one that sits a screen below the top is missed by a jump straight to the top.
 */
export const usePaginatedScrollingMessages = (
  messages: ChatMessage[] | undefined,
  userId: string | undefined,
  loadMore?: (oldestMessageId: number) => Promise<number>,
) => {
  // Told apart from a conversation with no message in it, before the default below hides it.
  const loaded = messages !== undefined
  messages = messages ?? []
  const initialScroll = useRef(messages === undefined)
  const outerDiv = useRef<HTMLDivElement | null>(null)
  const innerDiv = useRef<HTMLDivElement | null>(null)
  const isLoadingMore = useRef(false)
  // The oldest message for which the server answered that nothing comes before it.
  const startReachedAtId = useRef<number | undefined>(undefined)
  const retryLoadAfter = useRef(0)
  const lastScrollTop = useRef(0)
  // The oldest message shown at the last render, to tell when older ones were added above it.
  const prevOldestId = useRef<number | undefined>(undefined)
  // How far the top of the view is from the end of the list, noted at every scroll. What lies under
  // the reader does not change when older messages are added above them, so this is what keeps
  // their place.
  const lastFromBottom = useRef<number | undefined>(undefined)
  // Whether this render added older messages, and whether the reader's place was kept through it:
  // found before paint (the layout effect below) for the effect that runs after it.
  const olderLoaded = useRef<'held' | 'not-held' | false>(false)
  // A scroll-to-bottom we asked for that hasn't landed yet. Smooth scrolling takes a few hundred ms,
  // and `scrollTop` reads from the middle of that animation look exactly like "the user scrolled up".
  // That's the case when a channel is restored from localStorage: the cached messages trigger a smooth
  // scroll, then the fetched ones arrive mid-animation and we'd wrongly decide not to follow them.
  const pendingScrollToBottom = useRef(false)
  const [prevInnerDivHeight, setPrevInnerDivHeight] = useState<number>()
  const loadOlderIfNearTop = useEvent(() => {
    const el = outerDiv.current
    const oldest = last(messages)
    if (!loadMore || !el || !oldest || isLoadingMore.current) return
    if (el.scrollTop > LOAD_OLDER_WITHIN_PX) return
    if (startReachedAtId.current === oldest.id || Date.now() < retryLoadAfter.current) return
    // Released when the request settles, whatever its outcome: it used to be released by the list
    // growing, so one failed request kept every later one from being made.
    isLoadingMore.current = true
    loadMore(oldest.id)
      .then((count) => {
        if (count === 0) startReachedAtId.current = oldest.id
      })
      .catch((e) => {
        retryLoadAfter.current = Date.now() + LOAD_OLDER_RETRY_MS
        logApiError('get-channel-messages', e)
      })
      .finally(() => {
        isLoadingMore.current = false
      })
  })

  const [showMessages, setShowMessages] = useState(false)

  // Resolve `pendingScrollToBottom`: either the scroll reached the bottom, or the user took over.
  useEffect(() => {
    const el = outerDiv.current
    if (!el) return

    const onScroll = () => {
      // Only on the way up. The list opens by scrolling down to the bottom, sometimes smoothly from
      // the top, and that passes through the same stretch without anyone asking for history.
      const movedUp = el.scrollTop < lastScrollTop.current
      lastScrollTop.current = el.scrollTop
      lastFromBottom.current = el.scrollHeight - el.scrollTop
      if (movedUp) loadOlderIfNearTop()
      if (!pendingScrollToBottom.current) return
      if (el.scrollHeight - el.clientHeight - el.scrollTop <= BOTTOM_TOLERANCE_PX) {
        pendingScrollToBottom.current = false
      }
    }
    // A user gesture cancels the browser's smooth scroll, so it must cancel our intent too — otherwise
    // scrolling up to read history would get yanked back down by the next message.
    const onUserScroll = () => {
      pendingScrollToBottom.current = false
      // Resting at the very top there is nothing left to scroll, so no scroll event comes: the
      // gesture itself asks, which is also how a request that failed gets another try.
      loadOlderIfNearTop()
    }

    el.addEventListener('scroll', onScroll, {passive: true})
    el.addEventListener('wheel', onUserScroll, {passive: true})
    el.addEventListener('touchmove', onUserScroll, {passive: true})
    return () => {
      el.removeEventListener('scroll', onScroll)
      el.removeEventListener('wheel', onUserScroll)
      el.removeEventListener('touchmove', onUserScroll)
    }
  }, [])

  // Older messages arrived: keep the reader on the message they were on. Before paint, so the list
  // is never shown at the wrong place, and from the distance to the end of the list, which holds
  // whether or not the browser has already moved the scroll itself (scroll anchoring does in Chrome
  // and Firefox, not in Safari). It used to go to the top of what was loaded before, up to
  // `LOAD_OLDER_WITHIN_PX` away from where the reader was.
  useSafeLayoutEffect(() => {
    // Older messages were added above the ones shown: the oldest is now an earlier one, and the
    // one that was oldest is still there (it is not another conversation, nor a list cut back to its
    // newest page). Told from the messages themselves, however many came.
    const oldestId = last(messages)?.id
    const wasOldestId = prevOldestId.current
    prevOldestId.current = oldestId
    const loadedOlder =
      wasOldestId !== undefined &&
      oldestId !== undefined &&
      oldestId < wasOldestId &&
      messages.some((m) => m.id === wasOldestId)

    const el = outerDiv.current
    if (!loadedOlder) {
      olderLoaded.current = false
    } else if (!el || lastFromBottom.current === undefined) {
      olderLoaded.current = 'not-held'
    } else {
      debug('Loaded more messages, holding position')
      pendingScrollToBottom.current = false
      el.scrollTo({top: el.scrollHeight - lastFromBottom.current, left: 0, behavior: 'instant'})
      olderLoaded.current = 'held'
    }
  }, [messages])

  // Something new at the bottom (`data-entering`: a message, or the "is typing" dots). The list goes
  // to its end at once and before paint, so the bubble is on screen from the first frame of its
  // entrance (`bubble-in`): a smooth scroll brought it up from under the composer after it had
  // settled. The older messages are not animated: the new bubble is the one thing that moves. When
  // the reader is at the bottom, or wrote it themselves; someone reading further up is left where
  // they are. On every render: the dots come and go without the messages changing.
  const heightBefore = useRef<number | undefined>(undefined)
  const enteredRows = useRef(new WeakSet<Element>()).current
  const distanceFromBottom = useRef(0)
  useSafeLayoutEffect(() => {
    const el = outerDiv.current
    const inner = innerDiv.current
    if (!el || !inner) return
    const before = heightBefore.current
    const height = inner.clientHeight
    heightBefore.current = height
    const newRows = [...inner.querySelectorAll<HTMLElement>('[data-entering]')].filter(
      (row) => !enteredRows.has(row),
    )
    newRows.forEach((row) => enteredRows.add(row))
    if (!before || !newRows.length) return

    const hidden = before - el.clientHeight - el.scrollTop
    const wasAtBottom = hidden <= BOTTOM_TOLERANCE_PX || pendingScrollToBottom.current
    if (!wasAtBottom && !newRows.some((row) => row.dataset.entering === 'own')) return
    el.scrollTo({top: el.scrollHeight, left: 0, behavior: 'instant'})
    distanceFromBottom.current = 0
  })

  useEffect(() => {
    // Nothing to place yet, and nothing to show: the outline stays until the messages are here. The
    // empty list used to count as the messages, and uncovered a spinner between the two.
    if (!loaded) return
    const outerDivHeight = outerDiv?.current?.clientHeight ?? 0
    const innerDivHeight = innerDiv?.current?.clientHeight ?? 0
    const outerDivScrollTop = outerDiv?.current?.scrollTop ?? 0
    const difference = prevInnerDivHeight
      ? prevInnerDivHeight - outerDivHeight - outerDivScrollTop
      : 0
    // `difference` is derived from a scrollTop that may belong to a smooth scroll still in flight, so a
    // scroll-to-bottom we already asked for counts as being at the bottom.
    const isScrolledToBottom = difference <= 0 || pendingScrollToBottom.current

    const scrollToBottom = (behavior: ScrollBehavior) => {
      pendingScrollToBottom.current = true
      outerDiv?.current?.scrollTo({
        top: innerDivHeight! - outerDivHeight!,
        left: 0,
        behavior,
      })
    }

    if (olderLoaded.current === 'held') {
      // The reader's place was kept before paint, above: nothing to follow.
    } else if (olderLoaded.current === 'not-held' && prevInnerDivHeight) {
      // No scroll position was ever noted (the list had not moved yet).
      debug('Loaded more messages, holding position')
      // Loaded more messages, scroll to old top position
      const height = innerDivHeight! - prevInnerDivHeight!
      pendingScrollToBottom.current = false
      outerDiv?.current?.scrollTo({
        top: height,
        left: 0,
        behavior: 'auto',
      })
    } else if (!prevInnerDivHeight || isScrolledToBottom || initialScroll.current) {
      if (messages) {
        debug('Scenario 2')
        scrollToBottom(prevInnerDivHeight ? 'smooth' : 'auto')
        setShowMessages(true)
        initialScroll.current = false
      }
    } else if (messages[0]?.createdTime > Date.now() - 5000) {
      debug('Sent message')
      // Sent a message, scroll to bottom
      scrollToBottom('smooth')
    }

    setPrevInnerDivHeight(innerDivHeight)
  }, [messages])
  return {showMessages, outerDiv, innerDiv, distanceFromBottom}
}

export const useGroupedMessages = <T extends ChatMessage>(messages: T[] | undefined) => {
  return useMemo(() => {
    if (!messages) return

    // Group messages created within a short time of each other.
    const tempGrouped: T[][] = []
    let systemStatusGroup: T[] = []

    messages = messages ?? []
    messages = messages.slice().reverse()

    forEach(messages, (message, i) => {
      const isSystemStatus = message.visibility === 'system_status'
      const systemType = systemStatusType(message)
      if (isSystemStatus && systemType === 'left') return

      if (i === 0) {
        if (isSystemStatus) systemStatusGroup.push(message)
        else tempGrouped.push([message])
      } else {
        if (!messages) return
        const prevMessage = messages[i - 1]
        const timeDifference = Math.abs(message.createdTime - prevMessage.createdTime)
        const creatorsMatch = message.userId === prevMessage.userId
        const isMatchingPrevSystemStatus =
          prevMessage.visibility === 'system_status' && systemStatusType(prevMessage) === systemType

        if (isSystemStatus) {
          // Check if the current message should be grouped with the previous system_status message(s)
          if (isMatchingPrevSystemStatus && timeDifference < 4 * HOUR_MS) {
            systemStatusGroup.push(message)
          } else {
            if (systemStatusGroup.length > 0) {
              tempGrouped.push([...systemStatusGroup])
              systemStatusGroup = []
            }
            systemStatusGroup.push(message)
          }
        } else if (
          timeDifference < 2 * MINUTE_MS &&
          creatorsMatch &&
          !isMatchingPrevSystemStatus &&
          // Never across midnight: the day's row goes between two groups (`startsNewDay`).
          dayjs(message.createdTime).isSame(prevMessage.createdTime, 'day')
        ) {
          last(tempGrouped)?.push(message)
        } else {
          if (systemStatusGroup.length > 0) {
            tempGrouped.push([...systemStatusGroup])
            systemStatusGroup = []
          }
          tempGrouped.push([message])
        }
      }
    })

    if (systemStatusGroup.length > 0) tempGrouped.push(systemStatusGroup)

    return tempGrouped
  }, [JSON.stringify(messages)])
}
/**
 * Whether a group of messages opens a day of the conversation, in the reader's time zone: the first
 * group loaded, or one whose first message is not of the day the group before it ended on. The
 * conversation draws the day's row above such a group (`DaySeparator`).
 */
export const startsNewDay = (previous: ChatMessage[] | undefined, group: ChatMessage[]) => {
  const before = last(previous)
  return !before || !dayjs(group[0].createdTime).isSame(before.createdTime, 'day')
}

/**
 * The words of a message, without its layout. Not `richTextToString`: that one needs the text editor
 * (about 190 kB gzipped), and this file is loaded by every page, for the unread count.
 */
const textOf = (node: JSONContent | undefined): string =>
  node?.text ?? node?.content?.map(textOf).join('') ?? ''

const systemStatusType = (message: ChatMessage) => {
  const chatContent = textOf(message.content)
  return chatContent.includes('left the chat')
    ? 'left'
    : chatContent.includes('joined the chat')
      ? 'joined'
      : 'other'
}
