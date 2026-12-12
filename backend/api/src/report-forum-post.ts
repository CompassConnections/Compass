import {sendDiscordMessage} from 'common/discord/core'
import {DOMAIN} from 'common/envs/constants'
import {
  FORUM_REPORT_PARENT_TYPE,
  forumReportContentId,
  type ForumReportContentType,
  forumThreadHref,
} from 'common/forum'
import * as crypto from 'crypto'
import {log} from 'shared/monitoring/log'
import {createSupabaseDirectClient} from 'shared/supabase/init'
import {insert} from 'shared/supabase/utils'

import {APIErrors, APIHandler} from './helpers/endpoint'
import {getForumViewer, loadReadableReply, loadReadableThread} from './helpers/forum'
import {
  hideForumPostIfReportedEnough,
  holdIfReportedEnough,
  reportHoldDiscordLine,
} from './helpers/report-holds'

/**
 * Reports a thread or a reply (docs/forum.md §6) into the existing reports, read at
 * `/admin/reports`, which links to the post. Through the thread's wall: a post the reporter may not
 * read answers 404. The reported member is read from the post, never taken from the client.
 *
 * The #reports line on Discord names the people and links to the thread, as for any report, and
 * carries no word of the post: Discord is outside the forum's wall.
 *
 * Two things follow a report without a moderator (docs/automatic-moderation.md): the post is hidden
 * once two established members have reported it, and an author in their first days on Compass is put
 * on hold. Both before the response, and both said on the #reports line.
 */
export const reportForumPost: APIHandler<'report-forum-post'> = async (props, auth) => {
  const pg = createSupabaseDirectClient()
  const viewer = await getForumViewer(pg, auth.uid)

  let ownerId: string | null
  let type: ForumReportContentType
  let postId: number
  if (props.replyId !== undefined) {
    const {reply} = await loadReadableReply(pg, viewer, props.replyId)
    if (reply.thread_id !== props.threadId) throw APIErrors.notFound('Reply not found')
    ownerId = reply.user_id
    type = 'forum_reply'
    postId = reply.id
  } else {
    const thread = await loadReadableThread(pg, viewer, props.threadId)
    ownerId = thread.user_id
    type = 'forum_thread'
    postId = thread.id
  }
  if (ownerId === auth.uid) throw APIErrors.badRequest('You cannot report your own post')

  const description = props.description?.trim() || null
  await insert(pg, 'reports', {
    user_id: auth.uid,
    content_owner_id: ownerId,
    content_type: type,
    content_id: forumReportContentId(type, postId, crypto.randomUUID()),
    description,
    parent_id: String(props.threadId),
    parent_type: FORUM_REPORT_PARENT_TYPE,
  })

  const autoHidden = await hideForumPostIfReportedEnough(pg, type, postId)
  const hold = await holdIfReportedEnough(pg, ownerId)

  const continuation = async () => {
    try {
      const people = await pg.manyOrNone<{id: string; name: string; username: string}>(
        `select id, name, username from users where id = any($(ids))`,
        {ids: [auth.uid, ownerId].filter((id): id is string => !!id)},
      )
      const who = (id: string | null) => {
        const person = people.find((p) => p.id === id)
        return person
          ? `${person.name} ([@${person.username}](https://${DOMAIN}/${person.username}))`
          : 'a deleted account'
      }
      const where = `https://${DOMAIN}${forumThreadHref(props.threadId, type === 'forum_reply' ? postId : null)}`
      await sendDiscordMessage(
        `
      🚨 **New Report** 🚨
      **Type:** ${type === 'forum_reply' ? 'forum reply' : 'forum thread'} ([open it](${where}), members only)
      **Reporter:** ${who(auth.uid)}
      **Reported:** ${who(ownerId)}
      **Description:** ${description ?? '(none)'}
      **Read it at:** [/admin/reports](https://${DOMAIN}/admin/reports)
      ${autoHidden ? '**🙈 Hidden automatically** after reports from two members, until you restore or remove it.' : ''}
      ${reportHoldDiscordLine(hold)}
      `,
        'reports',
      )
    } catch (error) {
      log.error('Failed to send the forum report to Discord', {error})
    }
  }

  return {result: {success: true}, continue: continuation}
}
