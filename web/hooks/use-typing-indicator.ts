import {Editor} from '@tiptap/react'
import {ChatMessage} from 'common/chat-message'
import {useEffect, useRef} from 'react'
import {useSafeLayoutEffect} from 'web/hooks/use-safe-layout-effect'
import {useTypingByChannel} from 'web/hooks/use-typing-by-channel'
import {api} from 'web/lib/api'

// While someone types, their composer pings at most this often...
const TYPING_PING_INTERVAL_MS = 3000
// ...and the other side keeps showing the indicator this long after the last ping. A bit more than
// one interval so a ping arriving late doesn't make the dots flicker off and on.
// (`TYPING_EXPIRY_MS`, now in `use-typing-by-channel.ts`, with the receiving side.)

/**
 * The WhatsApp-style "… is typing" indicator for a private chat. Sends pings while `editor` is being
 * typed into, and returns the ids of the other members currently typing in `channelId`.
 *
 * `sendEnabled` is off while editing an already-sent message: that isn't a new message on its way.
 */
export function useTypingIndicator(props: {
  channelId: number
  userId: string
  editor: Editor | null
  messages: ChatMessage[] | undefined
  sendEnabled: boolean
}) {
  const {channelId, userId, editor, messages, sendEnabled} = props

  // Sending
  const lastPingRef = useRef(0)
  useEffect(() => {
    if (!editor || !sendEnabled) return
    const onUpdate = ({transaction}: {transaction: {docChanged: boolean}}) => {
      // Clearing the composer after a send is also an update; only text being added counts.
      if (!transaction.docChanged || editor.isEmpty) return
      const now = Date.now()
      if (now - lastPingRef.current < TYPING_PING_INTERVAL_MS) return
      lastPingRef.current = now
      api('set-channel-typing', {channelId}).catch(() => {
        // Best effort: a missed ping only means the dots don't show.
      })
    }
    editor.on('update', onUpdate)
    return () => {
      editor.off('update', onUpdate)
    }
  }, [editor, channelId, sendEnabled])

  // A sent message ends that bout of typing, so the next keystroke announces itself straight away.
  const newestMessageId = messages?.[0]?.id
  useEffect(() => {
    lastPingRef.current = 0
  }, [newestMessageId])

  // Receiving: every conversation's pings come on the one topic (`useTypingByChannel`); this
  // conversation's are read from it, so switching chats starts with nobody typing.
  const {typingByChannel, stopTyping} = useTypingByChannel(userId)

  // Their message arrived: they're done typing it. Left out in the very render that draws the message
  // (`arrivedFrom`), so its bubble takes the place of the dots instead of coming in under them.
  const newestMessage = messages?.[0]
  const handledMessageId = useRef<number | undefined>(undefined)
  const arrivedFrom =
    newestMessage && newestMessage.id !== handledMessageId.current
      ? newestMessage.userId
      : undefined
  useSafeLayoutEffect(() => {
    handledMessageId.current = newestMessage?.id
    if (newestMessage) stopTyping(channelId, newestMessage.userId)
  }, [newestMessage?.id])

  return (typingByChannel[channelId] ?? []).filter((id) => id !== arrivedFrom)
}
