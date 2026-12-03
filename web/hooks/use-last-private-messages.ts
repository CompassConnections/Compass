import {ChatMessage} from 'common/chat-message'
import {logApiError} from 'common/logger'
import {useEffect} from 'react'
import {useApiSubscription} from 'web/hooks/use-api-subscription'
import {useEvent} from 'web/hooks/use-event'
import {usePersistentLocalState} from 'web/hooks/use-persistent-local-state'
import {api} from 'web/lib/api'

export function useLastPrivateMessages(
  userId: string | undefined,
  channelIds?: number[] | undefined,
): Record<number, ChatMessage> {
  const key = `last-messages-${userId}`
  const [lastMessages, setLastMessages] = usePersistentLocalState<Record<number, ChatMessage>>(
    {},
    key,
  )

  const fetchLastMessages = useEvent(async () => {
    const messages = await api('get-last-messages', {channelIds})
    setLastMessages(messages)
  })

  useEffect(() => {
    if (!userId) {
      setLastMessages({})
      return
    }

    fetchLastMessages()
  }, [userId, channelIds?.join(',')])

  // A message for this member arrived (or the socket came back): the previews follow. They used to
  // be read once, so the inbox kept showing the message before, which is also what "typing…" would
  // give way to when the message being typed lands.
  useApiSubscription({
    topics: ['private-user-messages/' + userId],
    enabled: !!userId,
    onBroadcast: () => void fetchLastMessages().catch((e) => logApiError('get-last-messages', e)),
    onReconnect: () => void fetchLastMessages().catch((e) => logApiError('get-last-messages', e)),
  })

  return lastMessages
}
