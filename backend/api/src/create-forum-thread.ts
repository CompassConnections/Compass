import {isAdminId, isModId} from 'common/envs/constants'
import {
  FORUM_NEW_MEMBER_DAYS,
  type ForumCategory,
  forumCategorySpace,
  forumThreadHref,
  MAX_FORUM_THREAD_LENGTH,
  MAX_FORUM_THREADS_PER_DAY,
  maxForumThreadsPerDay,
} from 'common/forum'
import {type Notification} from 'common/notifications'
import {type User} from 'common/user'
import {createSupabaseDirectClient, type SupabaseDirectClient} from 'shared/supabase/init'
import {bulkInsertNotifications} from 'shared/supabase/notifications'
import {insert} from 'shared/supabase/utils'
import {broadcastForumChanged} from 'shared/websockets/helpers'

import {APIErrors, APIHandler} from './helpers/endpoint'
import {assertCanPost, assertPostSize, canReadCategory, getForumViewer} from './helpers/forum'

/**
 * Starts a thread (docs/forum.md §3). Nothing is posted anywhere else: no Discord message, no feed
 * item, no broadcast, since the forum is for members only.
 *
 * A thread from an admin or a moderator also gives every member who may read it an in-app
 * notification (§4), written in the transaction that creates the thread: the production API's CPU
 * is throttled once the response is sent, so work left for after it stalls.
 */
export const createForumThread: APIHandler<'create-forum-thread'> = async (props, auth) => {
  const pg = createSupabaseDirectClient()
  const viewer = await getForumViewer(pg, auth.uid)
  // A space category does not exist for a member outside the space.
  if (!canReadCategory(viewer, props.category)) throw APIErrors.notFound('Category not found')
  assertCanPost(viewer, props.category)
  assertPostSize(props.content, MAX_FORUM_THREAD_LENGTH)

  const {count} = await pg.one<{count: number}>(
    `select count(*)::int as count from forum_threads
     where user_id = $(userId) and created_time > now() - interval '24 hours'`,
    {userId: auth.uid},
  )
  // One a day for a member's first week, ten after it (docs/forum.md §6).
  const maxThreads = maxForumThreadsPerDay(viewer.user.createdTime)
  if (count >= maxThreads) {
    throw APIErrors.rateLimitExceeded(
      maxThreads === MAX_FORUM_THREADS_PER_DAY
        ? `You can start ${MAX_FORUM_THREADS_PER_DAY} threads a day. Try again tomorrow.`
        : `During your first ${FORUM_NEW_MEMBER_DAYS} days on Compass you can start one thread a day. Try again tomorrow.`,
    )
  }

  const id = await pg.tx(async (tx) => {
    const row = await insert(tx, 'forum_threads', {
      user_id: auth.uid,
      category: props.category,
      title: props.title.trim(),
      content: props.content as any,
    })
    if (isStaffAuthor(auth.uid)) {
      await announceThread(tx, {
        threadId: row.id,
        title: row.title,
        category: props.category,
        author: viewer.user,
      })
    }
    return row.id
  })

  broadcastForumChanged()
  return {id}
}

/**
 * Whose new threads are announced to everyone: admins and moderators, as `isAdminId` and `isModId`
 * tell them (`MOD_USER_IDS` is the admin list today).
 */
export const isStaffAuthor = (userId: string) => isAdminId(userId) || isModId(userId)

/**
 * One in-app notification per member who may read the thread: every account that is not banned,
 * or, for a space category, the active members of that space (the second wall). Not the author. It
 * subscribes nobody: later replies notify the author and those who replied, as for any thread.
 *
 * No email, no push, and no websocket broadcast (docs/forum.md §1): members see it on their next
 * fetch of the list. A space category's notification carries no title, as for replies.
 */
export const announceThread = async (
  pg: SupabaseDirectClient,
  params: {threadId: number; title: string; category: ForumCategory; author: User},
) => {
  const {threadId, title, category, author} = params
  const space = forumCategorySpace(category) ?? null
  // Every account, as the site's announcements do (`createBulkNotification`), less the bans.
  const recipients = await pg.map<string>(
    `select u.id from users u
     where u.id <> $(authorId)
       and not u.is_banned_from_posting
       and ($(space)::text is null or exists (
         select 1 from space_members sm
         where sm.user_id = u.id and sm.space = $(space) and sm.removed_until is null
       ))`,
    {authorId: author.id, space},
    (row: {id: string}) => row.id,
  )
  if (!recipients.length) return 0

  const createdTime = Date.now()
  const notifications: Notification[] = recipients.map((userId) => ({
    id: `forum-thread-${threadId}-${userId}`,
    userId,
    reason: 'forum_new_thread',
    createdTime,
    isSeen: false,
    sourceId: threadId.toString(),
    sourceType: 'forum_new_thread',
    sourceUpdateType: 'created',
    sourceUserName: author.name,
    sourceUserUsername: author.username,
    sourceUserAvatarUrl: author.avatarUrl,
    sourceText: '',
    ...(space ? {} : {sourceTitle: title}),
    sourceSlug: forumThreadHref(threadId),
    data: {threadId, category},
  }))
  await bulkInsertNotifications(notifications, pg, {broadcast: false})
  return notifications.length
}
