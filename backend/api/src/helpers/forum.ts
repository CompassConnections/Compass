import {type JSONContent} from '@tiptap/core'
import {isAdminId} from 'common/envs/constants'
import {
  type ForumAuthor,
  type ForumCannotReplyReason,
  forumCategoriesFor,
  type ForumCategory,
  forumCategorySpace,
  forumPostableCategoriesFor,
  type ForumReply,
  type ForumThread,
  MAX_FORUM_JSON_LENGTH,
} from 'common/forum'
import {isSuspiciousId} from 'common/moderation/suspicious'
import {type SpaceSlug} from 'common/spaces'
import {type User} from 'common/user'
import {richTextToString} from 'common/util/parse'
import {getSpaceMemberships} from 'shared/spaces'
import {type SupabaseDirectClient} from 'shared/supabase/init'
import {getUser} from 'shared/utils'

import {APIErrors, assertCanWrite} from './endpoint'

/**
 * The walls of the forum (docs/forum.md), for every forum endpoint. The tables have no grant for the
 * browser's anon key, so these are the only way in:
 *
 * 1. **Members only.** Every endpoint is authed, and the caller must have an account.
 * 2. **The ban.** A banned account, a provisional hold included, neither reads nor posts
 *    (`getForumViewer`).
 * 3. **The space wall.** A space category exists only for the members of that space: its threads are
 *    in no list of anyone else's, and its threads answer exactly as a thread that does not exist
 *    (`loadReadableThread`, `NOT_FOUND`). Admins see every category, to act on a report.
 * 4. **Hidden posts.** The title and body of a thread, and the body of a reply, a moderator removed are
 *    not returned to anyone but an admin (`toThread`, `toReply`).
 * 5. **Posting** passes the checks of sending a message (the account exists, is not banned, is not
 *    flagged) and, for a member who chose "only my spaces", is limited to the categories of their
 *    spaces (`postingRefusal`).
 */

/** The one answer for a thread the caller may not read, whether or not it exists. */
export const NOT_FOUND = 'Thread not found'

export type ForumViewer = {
  user: User
  isAdmin: boolean
  spaces: SpaceSlug[]
  /** Chose "only my spaces" and is in a space (docs/spaces.md §3). */
  spaceOnly: boolean
  categories: ForumCategory[]
  postableCategories: ForumCategory[]
}

/**
 * Who is asking, with what they may see. Refuses an account that is missing or banned: the forum is
 * for members, and a ban of any kind, a hold included, takes the forum away (docs/forum.md §1).
 */
export const getForumViewer = async (
  pg: SupabaseDirectClient,
  userId: string,
): Promise<ForumViewer> => {
  const user = await getUser(userId, pg)
  if (!user) throw APIErrors.unauthorized('Your account was not found')
  if (user.isBannedFromPosting) {
    throw APIErrors.forbidden('The forum is not available to this account')
  }
  const [memberships, profile] = await Promise.all([
    getSpaceMemberships(pg, userId),
    pg.oneOrNone<{discoverable_outside_spaces: boolean | null}>(
      `select discoverable_outside_spaces from profiles where user_id = $(userId)`,
      {userId},
    ),
  ])
  const spaces = memberships.map((m) => m.space)
  const spaceOnly = spaces.length > 0 && profile?.discoverable_outside_spaces === false
  const isAdmin = isAdminId(userId)
  return {
    user,
    isAdmin,
    spaces,
    spaceOnly,
    categories: forumCategoriesFor(spaces, isAdmin),
    postableCategories: forumPostableCategoriesFor(spaces, spaceOnly, isAdmin),
  }
}

/** Whether the viewer may read threads of this category. */
export const canReadCategory = (viewer: ForumViewer, category: string) =>
  (viewer.categories as string[]).includes(category)

export type ThreadRow = {
  id: number
  created_time: Date
  user_id: string | null
  category: ForumCategory
  title: string
  content: JSONContent
  edited_time: Date | null
  hidden: boolean
  /** Who last decided on hiding it: 'reports', 'moderator', or null when nobody has. */
  hide_decided_by: string | null
  locked: boolean
  last_activity_time: Date
  reply_count: number
  author_name: string | null
  author_username: string | null
  author_avatar_url: string | null
}

export type ReplyRow = {
  id: number
  thread_id: number
  created_time: Date
  user_id: string | null
  content: JSONContent
  edited_time: Date | null
  hidden: boolean
  hide_decided_by: string | null
  author_name: string | null
  author_username: string | null
  author_avatar_url: string | null
}

/** The columns of a thread as the list and the page read it, with its author. */
export const THREAD_COLUMNS = `
  t.id, t.created_time, t.user_id, t.category, t.title, t.content, t.edited_time, t.hidden, t.locked,
  t.hide_decided_by, t.last_activity_time,
  (select count(*)::int from forum_replies r where r.thread_id = t.id and not r.hidden) as reply_count,
  u.name as author_name, u.username as author_username, u.avatar_url as author_avatar_url`

/**
 * The thread, if the viewer may read it. A thread that does not exist and one in a space category
 * the viewer is not in get the same 404, with the same words, so the answer tells nothing.
 */
export const loadReadableThread = async (
  pg: SupabaseDirectClient,
  viewer: ForumViewer,
  threadId: number,
) => {
  const row = await pg.oneOrNone<ThreadRow>(
    `select ${THREAD_COLUMNS}
     from forum_threads t
     left join users u on u.id = t.user_id
     where t.id = $(threadId)`,
    {threadId},
  )
  if (!row || !canReadCategory(viewer, row.category)) throw APIErrors.notFound(NOT_FOUND)
  return row
}

/** The reply and its thread, if the viewer may read the thread. Same 404 as for the thread. */
export const loadReadableReply = async (
  pg: SupabaseDirectClient,
  viewer: ForumViewer,
  replyId: number,
) => {
  const reply = await pg.oneOrNone<{
    id: number
    thread_id: number
    user_id: string
    hidden: boolean
    hide_decided_by: string | null
    content: JSONContent
  }>(
    `select id, thread_id, user_id, hidden, hide_decided_by, content
     from forum_replies
     where id = $(replyId)`,
    {replyId},
  )
  if (!reply) throw APIErrors.notFound('Reply not found')
  // Through the thread's wall: a reply in a thread the viewer cannot read does not exist for them.
  let thread: ThreadRow
  try {
    thread = await loadReadableThread(pg, viewer, reply.thread_id)
  } catch {
    throw APIErrors.notFound('Reply not found')
  }
  return {reply, thread}
}

const millis = (time: Date | string | null) => (time == null ? null : new Date(time).valueOf())

const toAuthor = (row: {
  user_id: string | null
  author_name: string | null
  author_username: string | null
  author_avatar_url: string | null
}): ForumAuthor | null =>
  row.user_id && row.author_username
    ? {
        id: row.user_id,
        name: row.author_name ?? row.author_username,
        username: row.author_username,
        avatarUrl: row.author_avatar_url ?? undefined,
      }
    : null

/** A thread for the viewer: a removed one keeps neither title nor body, except for an admin. */
export const toThread = (row: ThreadRow, viewer: ForumViewer): ForumThread => {
  const withheld = row.hidden && !viewer.isAdmin
  return {
    id: row.id,
    category: row.category,
    title: withheld ? null : row.title,
    content: withheld ? null : row.content,
    author: toAuthor(row),
    createdTime: millis(row.created_time)!,
    editedTime: millis(row.edited_time),
    lastActivityTime: millis(row.last_activity_time)!,
    replyCount: row.reply_count,
    hidden: row.hidden,
    hiddenByReports: hiddenByReports(row),
    locked: row.locked,
  }
}

/** Hidden by reports (docs/forum.md §6), which no moderator has yet confirmed or undone. */
const hiddenByReports = (row: {hidden: boolean; hide_decided_by: string | null}) =>
  row.hidden && row.hide_decided_by === 'reports'

/**
 * Why a hidden post takes no edit, deletion or reply. A post hidden by reports is not said to be
 * removed by a moderator: nobody has read it yet.
 */
export const hiddenPostRefusal = (
  row: {hidden: boolean; hide_decided_by: string | null},
  kind: 'thread' | 'reply',
) =>
  hiddenByReports(row)
    ? `This ${kind} is hidden after reports, until a moderator has read it`
    : `A moderator removed this ${kind}`

/** A reply for the viewer: a removed one keeps no body, except for an admin. */
export const toReply = (row: ReplyRow, viewer: ForumViewer): ForumReply => ({
  id: row.id,
  threadId: row.thread_id,
  author: toAuthor(row),
  createdTime: millis(row.created_time)!,
  editedTime: millis(row.edited_time),
  content: row.hidden && !viewer.isAdmin ? null : row.content,
  hidden: row.hidden,
  hiddenByReports: hiddenByReports(row),
})

/**
 * Why the viewer may not post in this category, or undefined when they may. The account checks are
 * those of sending a message (`sendPrivateUserMessage`): the ban is already refused by
 * `getForumViewer`, and a flagged account may not post.
 */
export const postingRefusal = (
  viewer: ForumViewer,
  category: ForumCategory,
): Extract<ForumCannotReplyReason, 'space_only' | 'restricted'> | undefined => {
  if (isSuspiciousId(viewer.user.id)) return 'restricted'
  if (!(viewer.postableCategories as string[]).includes(category)) return 'space_only'
  return undefined
}

/** Throws when the viewer may not post in this category. */
export const assertCanPost = (viewer: ForumViewer, category: ForumCategory) => {
  // Already refused by `getForumViewer`; kept so a write path never depends on a read path's check.
  assertCanWrite(viewer.user)
  const refusal = postingRefusal(viewer, category)
  if (refusal === 'restricted') {
    throw APIErrors.forbidden('Your account cannot post in the forum')
  }
  if (refusal === 'space_only') {
    throw APIErrors.forbidden(
      'You chose to be found only in your spaces, so you can post only in the categories of your spaces. You can change this in Settings.',
    )
  }
}

/** Checks the size of a post: the text against `maxChars`, the stored JSON against its own cap. */
export const assertPostSize = (content: JSONContent, maxChars: number) => {
  const text = richTextToString(content).trim()
  if (!text) throw APIErrors.badRequest('Write something first')
  if (text.length > maxChars) {
    throw APIErrors.badRequest(`Too long: keep it under ${maxChars} characters.`)
  }
  if (JSON.stringify(content).length > MAX_FORUM_JSON_LENGTH) {
    throw APIErrors.badRequest('Too long, or too much formatting.')
  }
}

/** The space of the thread's category, for the notification and its recipients. */
export const threadSpace = (category: ForumCategory) => forumCategorySpace(category)
