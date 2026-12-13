import {type JSONContent} from '@tiptap/core'
import {type MessageKind} from 'common/closed-conversations'
export type ChatVisibility = 'private' | 'system_status' | 'introduction'

export type ChatMessage = {
  id: number
  userId: string
  channelId: string
  content: JSONContent
  createdTime: number // TODO: switch to Date
  visibility: ChatVisibility
  isEdited: boolean
  reactions: any
  /**
   * 'decline' for a message sent through "Not for me" (docs/closed-conversations.md), null or absent
   * otherwise. Absent from an API older than the column.
   */
  kind?: MessageKind | null
}

/** The name a member is called by in a conversation: the first word of their display name, or the
 *  first two when the first is an initial or a title ("J. Smith" stays "J. Smith", not "J."). */
export const getFirstName = (name: string) => {
  const parts = name.trim().split(/\s+/)
  const first = parts[0].endsWith('.') && parts.length > 1 ? parts.slice(0, 2).join(' ') : parts[0]
  return first
}

/**
 * What a conversation is called from the names of its other members: the first two, then how many
 * more ("Ana, Ben & 2 more"). The header of the conversation's page and the title of a group
 * message's push notification (docs/push-notifications.md) both use it, so a member reads the same
 * name in both.
 */
export const groupChatName = (names: string[]) =>
  names.slice(0, 2).join(', ') + (names.length > 2 ? ` & ${names.length - 2} more` : '')
