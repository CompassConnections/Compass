import {isAdminId} from 'common/envs/constants'
import {
  FORUM_NEW_MEMBER_DAYS,
  FORUM_NOTIFICATION_THROTTLE_HOURS,
  forumThreadHref,
  MAX_FORUM_REPLIES_PER_DAY,
  MAX_FORUM_REPLY_LENGTH,
  maxForumRepliesPerDay,
} from 'common/forum'
import {type Notification} from 'common/notifications'
import {type User} from 'common/user'
import * as crypto from 'crypto'
import {log} from 'shared/monitoring/log'
import {createSupabaseDirectClient, type SupabaseDirectClient} from 'shared/supabase/init'
import {insertNotificationToSupabase} from 'shared/supabase/notifications'
import {getPrivateUser} from 'shared/utils'
import {broadcastForumChanged} from 'shared/websockets/helpers'

import {APIErrors, APIHandler} from './helpers/endpoint'
import {
  assertCanPost,
  assertPostSize,
  getForumViewer,
  hiddenPostRefusal,
  loadReadableThread,
  type ThreadRow,
  threadSpace,
} from './helpers/forum'

/**
 * Replies to a thread (docs/forum.md §3). Flat: a reply answers the thread, not another reply. Then
 * tells the thread's author and everyone who replied (§4), before the response, since the production
 * API's CPU is throttled once the response is sent.
 */
export const createForumReply: APIHandler<'create-forum-reply'> = async (props, auth) => {
  const pg = createSupabaseDirectClient()
  const viewer = await getForumViewer(pg, auth.uid)
  const thread = await loadReadableThread(pg, viewer, props.threadId)
  if (thread.hidden) throw APIErrors.forbidden(hiddenPostRefusal(thread, 'thread'))
  if (thread.locked) throw APIErrors.forbidden('This thread is locked: it takes no new reply')
  assertCanPost(viewer, thread.category)
  assertPostSize(props.content, MAX_FORUM_REPLY_LENGTH)

  const {count} = await pg.one<{count: number}>(
    `select count(*)::int as count from forum_replies
     where user_id = $(userId) and created_time > now() - interval '24 hours'`,
    {userId: auth.uid},
  )
  // Ten a day for a member's first week, a hundred after it (docs/forum.md §6).
  const limit = maxForumRepliesPerDay(viewer.user.createdTime)
  if (count >= limit) {
    throw APIErrors.rateLimitExceeded(
      limit < MAX_FORUM_REPLIES_PER_DAY
        ? `During your first ${FORUM_NEW_MEMBER_DAYS} days on Compass you can post ${limit} replies a day. Try again tomorrow.`
        : `You can post ${limit} replies a day. Try again tomorrow.`,
    )
  }

  const reply = await pg.tx(async (tx) => {
    const row = await tx.one<{id: number}>(
      `insert into forum_replies (thread_id, user_id, content)
       values ($(threadId), $(userId), $(content)) returning id`,
      {threadId: thread.id, userId: auth.uid, content: props.content},
    )
    await tx.none(`update forum_threads set last_activity_time = now() where id = $(threadId)`, {
      threadId: thread.id,
    })
    return row
  })
  broadcastForumChanged()

  try {
    await notifyThreadParticipants(pg, {thread, replyId: reply.id, author: viewer.user})
  } catch (error) {
    // The reply stands; a missed notification is not worth failing it for.
    log.error('Failed to notify the participants of a forum thread', {error, threadId: thread.id})
  }

  return {id: reply.id}
}

/**
 * The author of the thread and everyone who replied to it, except the one who just did (§4). Each
 * gets an in-app notification at most once a day per thread, unless they muted the thread, and only
 * while they may still read it: a member who left the space of a space category, or was banned, is
 * left out. No email, no push, and no websocket broadcast: nothing of the forum travels there (§1).
 *
 * The notification of a space category carries no thread title, so a member who leaves the space
 * afterwards is not left holding one in their list.
 */
export const notifyThreadParticipants = async (
  pg: SupabaseDirectClient,
  params: {thread: ThreadRow; replyId: number; author: User},
) => {
  const {thread, replyId, author} = params
  const space = threadSpace(thread.category) ?? null

  const candidates = await pg.manyOrNone<{user_id: string; in_space: boolean}>(
    `with participants as (
       select user_id from forum_threads where id = $(threadId) and user_id is not null
       union
       select user_id from forum_replies where thread_id = $(threadId) and not hidden
     )
     select p.user_id,
            ($(space)::text is null or exists (
              select 1 from space_members sm
              where sm.user_id = p.user_id and sm.space = $(space) and sm.removed_until is null
            )) as in_space
     from participants p
     join users u on u.id = p.user_id
     left join forum_subscriptions s on s.user_id = p.user_id and s.thread_id = $(threadId)
     where p.user_id <> $(authorId)
       and not u.is_banned_from_posting
       and coalesce(s.muted, false) = false
       and (s.last_notified_time is null
            or s.last_notified_time < now() - make_interval(hours => $(hours)))`,
    {threadId: thread.id, space, authorId: author.id, hours: FORUM_NOTIFICATION_THROTTLE_HOURS},
  )

  for (const {user_id: userId, in_space: inSpace} of candidates) {
    // The space wall, on the way out as on the way in. Admins read every category.
    if (!inSpace && !isAdminId(userId)) continue

    const privateUser = await getPrivateUser(userId)
    if (!privateUser) continue
    if (privateUser.notificationPreferences?.opt_out_all?.includes('browser')) continue
    // A member who blocked the replier, or whom the replier blocked, does not hear from them.
    if (
      privateUser.blockedUserIds?.includes(author.id) ||
      privateUser.blockedByUserIds?.includes(author.id)
    ) {
      continue
    }

    const notification: Notification = {
      id: crypto.randomUUID(),
      userId,
      reason: 'forum_reply',
      createdTime: Date.now(),
      isSeen: false,
      sourceId: replyId.toString(),
      sourceType: 'forum_reply',
      sourceUpdateType: 'created',
      sourceUserName: author.name,
      sourceUserUsername: author.username,
      sourceUserAvatarUrl: author.avatarUrl,
      // Never the reply's text, and the title only outside a space category (see above).
      sourceText: '',
      ...(space ? {} : {sourceTitle: thread.title}),
      sourceSlug: forumThreadHref(thread.id, replyId),
      data: {threadId: thread.id, category: thread.category},
    }
    await insertNotificationToSupabase(notification, pg, {broadcast: false})

    await pg.none(
      `insert into forum_subscriptions (user_id, thread_id, last_notified_time)
       values ($(userId), $(threadId), now())
       on conflict (user_id, thread_id) do update set last_notified_time = now()`,
      {userId, threadId: thread.id},
    )
  }
}
