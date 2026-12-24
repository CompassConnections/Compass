import {type JSONContent} from '@tiptap/core'
import {ChatMessage} from 'common/chat-message'
import {logApiError} from 'common/logger'
import {findLast, isEqual, last} from 'lodash'
import {useSyncExternalStore} from 'react'

/**
 * Messages the member has sent that the conversation has not fetched back yet.
 *
 * The conversation draws them at once (`withOutgoing`), so a message is in the transcript the moment
 * "Send" is pressed, instead of after the request that stores it and the one that fetches it. The
 * stored message then takes the place of its own bubble: it is drawn under the same React key, so
 * nothing moves and nothing is drawn twice.
 *
 * Not for the first message of a 1:1 conversation, which is reviewed before it is delivered and has a
 * bubble that says so (`web/lib/pending-openers.ts`). A store rather than component state for the same
 * reason as there: the member can leave the conversation before the API has answered, and a message
 * that failed meanwhile has to be there to go back in the composer when they return.
 */
export type OutgoingMessage = {
  /** The React key of the bubble, before and after the stored message takes over. */
  key: string
  /** Negative, so it is never the id of a stored message. */
  id: number
  content: JSONContent
  /** Where it is in the transcript: now, or just after the newest message if this clock is behind. */
  createdTime: number
  /** When "Send" was pressed, on this device's clock. */
  sentAt: number
  /** The newest message of the conversation at that moment: the stored one comes after it. */
  afterId: number
  /**
   * - `sending`: waiting for its turn, or for the API.
   * - `accepted`: the API has it; the conversation has not been fetched since.
   * - `settled`: fetched since. Kept only for its key, never drawn by itself.
   * - `failed`: not sent, waiting to go back in the composer (`takeFailedMessages`).
   */
  status: 'sending' | 'accepted' | 'settled' | 'failed'
  /** The stored message it became, once seen. An edit changes the content it was recognised by. */
  storedId?: number
}

/** A message as the transcript draws it: a stored one, or one on its way. */
export type TranscriptMessage = ChatMessage & {
  /** The React key to use instead of the id. */
  clientKey?: string
  /** Not stored yet, so it has no id to edit, delete or react to. */
  sending?: boolean
  /** When it appeared on this screen while the conversation was open: its bubble grows in. */
  enteredAt?: number
}

type Delivery = {
  post: (content: JSONContent) => Promise<unknown>
  /** Fetches the conversation again, so that the stored message is there to take over. */
  refresh: () => Promise<unknown>
  /**
   * Tells the member. Returns whether the message was dealt with there (a refusal that has a bubble
   * of its own); otherwise its text goes back in the composer.
   */
  onError: (error: unknown, content: JSONContent) => boolean
}

const NONE: OutgoingMessage[] = []
// By conversation, in the order they were sent.
const store = new Map<number, OutgoingMessage[]>()
const deliveries = new Map<string, Delivery>()
const draining = new Set<number>()
const listeners = new Set<() => void>()
let lastId = 0

/** A conversation's messages on their way, in the order they were sent. */
export const getOutgoingMessages = (channelId: number) => store.get(channelId) ?? NONE

function write(channelId: number, messages: OutgoingMessage[]) {
  store.set(channelId, messages)
  listeners.forEach((l) => l())
}

const update = (channelId: number, key: string, change: Partial<OutgoingMessage>) =>
  write(
    channelId,
    getOutgoingMessages(channelId).map((m) => (m.key === key ? {...m, ...change} : m)),
  )

/** Draws a message in its conversation now and sends it, after the ones sent before it. */
export function sendOutgoingMessage(
  channelId: number,
  content: JSONContent,
  newest: Pick<ChatMessage, 'id' | 'createdTime'> | undefined,
  delivery: Delivery,
) {
  const id = --lastId
  const key = `outgoing${id}`
  const now = Date.now()
  const newestTime = Math.max(
    newest?.createdTime ?? 0,
    last(getOutgoingMessages(channelId))?.createdTime ?? 0,
  )
  deliveries.set(key, delivery)
  write(channelId, [
    ...getOutgoingMessages(channelId),
    {
      key,
      id,
      content,
      createdTime: Math.max(now, newestTime + 1),
      sentAt: now,
      afterId: newest?.id ?? 0,
      status: 'sending',
    },
  ])
  void drain(channelId)
}

// One at a time, so that messages sent in a row are stored in the order they were written.
async function drain(channelId: number) {
  if (draining.has(channelId)) return
  draining.add(channelId)
  let next: OutgoingMessage | undefined
  while ((next = getOutgoingMessages(channelId).find((m) => m.status === 'sending'))) {
    const {key, content} = next
    const delivery = deliveries.get(key)!
    try {
      await delivery.post(content)
    } catch (error) {
      const handled = delivery.onError(error, content)
      // The ones written after it wait with it: sent alone they could make no sense, and whatever
      // stopped the first (no network, a block) most likely stops them too.
      write(
        channelId,
        getOutgoingMessages(channelId)
          .filter((m) => !(handled && m.key === key))
          .map((m) => (m.status === 'sending' ? {...m, status: 'failed' as const} : m)),
      )
      continue
    }
    update(channelId, key, {status: 'accepted'})
    // Not awaited: the next message does not wait for it. If it fails, the bubble stays until a later
    // fetch brings the stored message.
    delivery
      .refresh()
      .then(() => update(channelId, key, {status: 'settled'}))
      .catch((e) => logApiError('get-channel-messages', e))
      .finally(() => deliveries.delete(key))
  }
  draining.delete(channelId)
}

/** The texts that could not be sent, oldest first. Each is handed out once. */
export function takeFailedMessages(channelId: number): JSONContent[] {
  const failed = getOutgoingMessages(channelId).filter((m) => m.status === 'failed')
  if (!failed.length) return []
  failed.forEach((m) => deliveries.delete(m.key))
  write(
    channelId,
    getOutgoingMessages(channelId).filter((m) => m.status !== 'failed'),
  )
  return failed.map((m) => m.content)
}

/** Remembers which stored message each bubble became, from what `withOutgoing` recognised. */
export function noteStoredMessages(channelId: number, messages: TranscriptMessage[]) {
  const idByKey = new Map(
    messages.filter((m) => m.clientKey && !m.sending).map((m) => [m.clientKey, m.id]),
  )
  const outgoing = getOutgoingMessages(channelId)
  if (!outgoing.some((m) => m.storedId === undefined && idByKey.has(m.key))) return
  write(
    channelId,
    outgoing.map((m) => ({...m, storedId: m.storedId ?? idByKey.get(m.key)})),
  )
}

/**
 * The transcript, newest first: the stored messages, with the ones on their way after them.
 *
 * A stored message is recognised as one of ours by its content, among the member's own that came
 * after the newest message at the time: the API does not say which id it gave, and the conversation
 * is often fetched (over the socket) before it has answered at all.
 */
export function withOutgoing(
  stored: ChatMessage[] | undefined,
  outgoing: OutgoingMessage[],
  userId: string,
  channelId: number,
): TranscriptMessage[] | undefined {
  if (!stored || !outgoing.length) return stored
  const bubbleOf = new Map<number, OutgoingMessage>()
  outgoing.forEach((m) => m.storedId !== undefined && bubbleOf.set(m.storedId, m))

  const waiting: TranscriptMessage[] = []
  for (const m of outgoing) {
    if (m.storedId !== undefined || m.status === 'failed') continue
    // The oldest that fits: the same text sent twice is two messages, in the order of the bubbles.
    const match = findLast(
      stored,
      (s) =>
        s.id > m.afterId &&
        s.userId === userId &&
        !bubbleOf.has(s.id) &&
        isEqual(s.content, m.content),
    )
    if (match) bubbleOf.set(match.id, m)
    else if (m.status !== 'settled')
      waiting.push({
        id: m.id,
        userId,
        channelId: `${channelId}`,
        content: m.content,
        createdTime: m.createdTime,
        visibility: 'private',
        isEdited: false,
        reactions: {},
        clientKey: m.key,
        sending: true,
        enteredAt: m.sentAt,
      })
  }
  return [
    ...waiting.reverse(),
    ...stored.map((s) => {
      const bubble = bubbleOf.get(s.id)
      return bubble ? {...s, clientKey: bubble.key, enteredAt: bubble.sentAt} : s
    }),
  ]
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useOutgoingMessages(channelId: number): OutgoingMessage[] {
  return useSyncExternalStore(
    subscribe,
    () => getOutgoingMessages(channelId),
    () => NONE,
  )
}
