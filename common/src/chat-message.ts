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
