import {ChatMessage} from 'common/chat-message'
import {convertSQLtoTS, Row, tsToMillis} from 'common/supabase/utils'
import {stripForeignMedia} from 'common/util/rich-text-media'
import {decryptMessage} from 'shared/encryption'

export type DbChatMessage = ChatMessage & {
  ciphertext: string
  iv: string
  tag: string
}

export const convertPrivateChatMessage = (row: Row<'private_user_messages'>) => {
  const message = convertSQLtoTS<'private_user_messages', DbChatMessage>(row, {
    // TODO: do not convert, stick to Date everywhere (zod converts Date -> String -> Date between front and back end)
    created_time: tsToMillis as any,
  })
  parseMessageObject(message)
  return message as ChatMessage
}

type MessageObject = {
  ciphertext: string | null
  iv: string | null
  tag: string | null
  content?: any
}

export function parseMessageObject(message: MessageObject) {
  if (!(message.ciphertext && message.iv && message.tag)) {
    console.warn('Cannot decrypt text (missing value):', message)
    return
  }
  // Without the pictures and videos hosted elsewhere: a message written before they were taken out
  // on write (`contentSchema`) is stored encrypted and is not rewritten, so it is cleaned each time
  // it is read. Here, and not in the web app alone, since an app installed before that change draws
  // whatever `src` it is sent, which tells the sender the reader's IP address and when they read it.
  message.content = stripForeignMedia(
    JSON.parse(
      decryptMessage({
        ciphertext: message.ciphertext,
        iv: message.iv,
        tag: message.tag,
      }),
    ),
  )
  delete (message as any).ciphertext
  delete (message as any).iv
  delete (message as any).tag
}

export function getDecryptedMessage(message: MessageObject) {
  parseMessageObject(message)
  return message.content
}
