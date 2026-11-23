import {toast} from 'react-hot-toast'
import {api} from 'web/lib/api'

/**
 * Whether a member can add an emoji reaction to a chat message. Off: see docs/message-reactions.md
 * for why, and for the rules to follow if it is ever turned back on.
 *
 * UI only. The `react-to-message` endpoint and the `reactions` column are untouched, so reactions
 * left before this was switched off still show, and their author can still take theirs back.
 */
export const MESSAGE_REACTIONS_ENABLED: boolean = false

export const handleReaction = async (reaction: string, id: number, toDelete?: boolean) => {
  // console.log('handleReaction', {reaction, id, toDelete})
  try {
    await api('react-to-message', {
      messageId: id,
      reaction,
      toDelete,
    })
  } catch (error) {
    console.error('Error reacting to message:', error)
    toast.error('Failed to add reaction')
  }
}
