import {type JSONContent} from '@tiptap/core'
import {sendPrivateUserMessage} from 'api/create-private-user-message'
import {APIErrors, APIHandler} from 'api/helpers/endpoint'
import {log} from 'shared/monitoring/log'
import {verifyReplyToken} from 'shared/push-reply-token'
import {createSupabaseDirectClient} from 'shared/supabase/init'

/** The `context` of a refused reply token, so a client can tell why without reading the sentence. */
export const REPLY_TOKEN_REFUSED_CODE = 'REPLY_TOKEN_REFUSED'
export const REPLY_TOKEN_EXPIRED_CODE = 'REPLY_TOKEN_EXPIRED'
export const REPLY_DEVICE_SIGNED_OUT_CODE = 'REPLY_DEVICE_SIGNED_OUT'

/**
 * A reply typed in the Android notification of a message (docs/push-notifications.md, "Replying from
 * the notification"). Not signed in: the app's native code has no Firebase session, so the reply
 * token the server put in the push stands in for one. It names the member, the conversation and the
 * device's push subscription, and is refused once it has expired or the subscription is gone (sign-out
 * deletes it).
 *
 * The message then goes through exactly the checks of `create-private-user-message`
 * (`sendPrivateUserMessage`), and the conversation is marked read for its author in the same
 * transaction: they answered it, so it should not wait for them as unread in the app.
 *
 * A refusal is an HTTP error with a status and a message, which the app tells apart from a network
 * failure: 401 for the token or the device, 400 for the text, 403 for the conversation (a block, the
 * closed-conversation lock, a ban), 429 for the rate limit.
 */
export const replyFromNotification: APIHandler<'reply-from-notification'> = async ({
  token,
  text,
}) => {
  const check = verifyReplyToken(token)
  if (!check.ok) {
    log.info('Refused a notification reply token', {reason: check.reason})
    if (check.reason === 'expired') {
      throw APIErrors.unauthorized('This notification can no longer be answered', {
        context: REPLY_TOKEN_EXPIRED_CODE,
      })
    }
    // 'no-secret' too: this server cannot check the token, which is the same as not trusting it.
    throw APIErrors.unauthorized('Invalid reply token', {context: REPLY_TOKEN_REFUSED_CODE})
  }
  const {userId, channelId, subscriptionId} = check.claims

  const pg = createSupabaseDirectClient()
  const device = await pg.oneOrNone(
    `select 1
     from push_subscriptions_mobile
     where id = $1
       and user_id = $2`,
    [subscriptionId, userId],
  )
  if (!device) {
    throw APIErrors.unauthorized('This device is no longer signed in', {
      context: REPLY_DEVICE_SIGNED_OUT_CODE,
    })
  }

  const content = plainTextToMessageContent(text)
  if (!content) throw APIErrors.badRequest('The reply is empty')

  await sendPrivateUserMessage(userId, {content, channelId}, {markSeen: true})
  return {success: true}
}

/**
 * Plain text typed in a notification, as the document the app's composer makes of the same text on a
 * phone: Enter starts a new paragraph there (`submitOnEnter={false}`), so each line is a paragraph,
 * and an empty line an empty paragraph. Blank lines and spaces around the whole text are dropped.
 * Null when nothing is left.
 */
export function plainTextToMessageContent(text: string): JSONContent | null {
  const trimmed = text.replace(/\r\n?/g, '\n').trim()
  if (!trimmed) return null
  return {
    type: 'doc',
    content: trimmed
      .split('\n')
      .map((line) =>
        line ? {type: 'paragraph', content: [{type: 'text', text: line}]} : {type: 'paragraph'},
      ),
  }
}
