import {createSupabaseDirectClient} from 'shared/supabase/init'

import {APIHandler} from './helpers/endpoint'
import {
  getForumViewer,
  loadReadableThread,
  postingRefusal,
  type ReplyRow,
  toReply,
  toThread,
} from './helpers/forum'

/**
 * One thread and its replies, oldest first (docs/forum.md §3). A thread the caller may not read
 * (a space category they are not in) answers 404, as a thread that does not exist does. A removed
 * thread or reply keeps its place, without its text, except for admins.
 */
export const getForumThread: APIHandler<'get-forum-thread'> = async ({id}, auth) => {
  const pg = createSupabaseDirectClient()
  const viewer = await getForumViewer(pg, auth.uid)
  const row = await loadReadableThread(pg, viewer, id)

  const [replies, subscription] = await Promise.all([
    pg.manyOrNone<ReplyRow>(
      `select r.id, r.thread_id, r.created_time, r.user_id, r.content, r.edited_time, r.hidden,
              r.hide_decided_by,
              u.name as author_name, u.username as author_username, u.avatar_url as author_avatar_url
       from forum_replies r
       left join users u on u.id = r.user_id
       where r.thread_id = $(id)
       order by r.created_time, r.id`,
      {id},
    ),
    pg.oneOrNone<{muted: boolean}>(
      `select muted from forum_subscriptions where user_id = $(userId) and thread_id = $(id)`,
      {userId: auth.uid, id},
    ),
  ])

  const cannotReplyReason = row.hidden
    ? ('removed' as const)
    : row.locked
      ? ('locked' as const)
      : postingRefusal(viewer, row.category)

  return {
    thread: toThread(row, viewer),
    replies: replies.map((reply) => toReply(reply, viewer)),
    muted: subscription?.muted ?? false,
    ...(cannotReplyReason ? {cannotReplyReason} : {}),
  }
}
