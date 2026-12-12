import {sendDiscordMessage} from 'common/discord/core'
import {DOMAIN} from 'common/envs/constants'
import {Row} from 'common/supabase/utils'
import {tryCatch} from 'common/util/try-catch'
import {createSupabaseDirectClient} from 'shared/supabase/init'
import {insert} from 'shared/supabase/utils'

import {APIErrors, APIHandler} from './helpers/endpoint'
import {holdIfReportedEnough, reportHoldDiscordLine} from './helpers/report-holds'
import {assertReportableConversation, freezeConversation} from './helpers/reported-conversations'

// abusable: people can report the wrong person, that didn't write the comment
// but in practice we check it manually and nothing bad happens to them automatically
// One thing now is automatic: enough reports put the reported account on the provisional hold
// (`holdIfReportedEnough`). It counts a report only where the reporter can know the person they
// name: a report about the member, from someone that member wrote to. A report naming the owner of
// a comment or anything else, which nothing here checks, never counts.
export const report: APIHandler<'report'> = async (body, auth) => {
  const {
    contentOwnerId,
    contentType,
    contentId,
    description,
    parentId,
    parentType,
    channelId,
    messageId,
  } = body

  const pg = createSupabaseDirectClient()

  // An attached conversation (docs/reported-conversations.md) is checked before anything is written.
  if (messageId !== undefined && channelId === undefined) {
    throw APIErrors.badRequest('A message can only be reported with the conversation it is in.')
  }
  if (channelId !== undefined) {
    await assertReportableConversation(pg, {
      channelId,
      messageId,
      reporterId: auth.uid,
      reportedId: contentOwnerId,
    })
  }

  // The copy of the conversation is made in the report's transaction and before the response: the
  // prod API's CPU is throttled once the response is sent, so a continuation is not sure to run, and
  // a message deleted in between would be lost to the report.
  const result = await tryCatch(
    pg.tx(async (tx) => {
      await insert(tx, 'reports', {
        user_id: auth.uid,
        content_owner_id: contentOwnerId,
        content_type: contentType,
        content_id: contentId,
        description,
        parent_id: parentId,
        parent_type: parentType,
      })
      if (channelId === undefined) return null
      return await freezeConversation(tx, {
        reportId: contentId,
        channelId,
        reporterId: auth.uid,
        reportedId: contentOwnerId,
        anchorMessageId: messageId,
      })
    }),
  )

  if (result.error) {
    throw APIErrors.internalServerError('Failed to create report: ' + result.error.message)
  }
  // The number of messages copied, or null when no conversation was attached.
  const frozenCount = result.data

  // Before the response, like the copy above: a hold that waited for the continuation might not
  // be placed until the next request wakes the instance (docs/automatic-moderation.md).
  const hold = await holdIfReportedEnough(pg, contentOwnerId)

  const continuation = async () => {
    try {
      const {data: reporter, error} = await tryCatch(
        pg.oneOrNone<Row<'users'>>('select * from users where id = $1', [auth.uid]),
      )
      if (error) {
        console.error('Failed to get user for report', error)
        return
      }
      const {data: reported, error: userError} = await tryCatch(
        pg.oneOrNone<Row<'users'>>('select * from users where id = $1', [contentOwnerId]),
      )
      if (userError) {
        console.error('Failed to get reported user for report', userError)
        return
      }
      const message: string = `
      🚨 **New Report** 🚨
      **Type:** ${contentType}
      **Content ID:** ${contentId}
      **Reporter:** ${reporter?.name} ([@${reporter?.username}](https://${DOMAIN}/${reporter?.username}))
      **Reported:** ${reported?.name} ([@${reported?.username}](https://${DOMAIN}/${reported?.username}))
      **Description:** ${description ?? '(none)'}
      **Conversation:** ${conversationLine(frozenCount, messageId)}
      ${reportHoldDiscordLine(hold)}
      `
      await sendDiscordMessage(message, 'reports')
    } catch (e) {
      console.error('Failed to send discord reports', e)
    }
  }

  return {
    success: true,
    result: {},
    continue: continuation,
  }
}

/**
 * The #reports line about an attached conversation. Never any message text: Discord is not where a
 * private conversation is read, and the copy is opened only at /admin/reports, where it is logged.
 */
function conversationLine(frozenCount: number | null, messageId?: number) {
  const where = `[/admin/reports](https://${DOMAIN}/admin/reports)`
  if (frozenCount === null) return `not attached (${where})`
  const messages = `${frozenCount} message${frozenCount === 1 ? '' : 's'}`
  const anchor = messageId === undefined ? '' : ', one marked by the reporter'
  return `attached, ${messages}${anchor}; read it at ${where}`
}
