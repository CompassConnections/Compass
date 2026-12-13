import {type JSONContent} from '@tiptap/core'
import {type SpaceSlug} from 'common/spaces'
import {DAY_MS} from 'common/util/time'

/**
 * The forum (docs/forum.md): members talking to each other in the open, among members only.
 *
 * Every read and write goes through an authed API endpoint. The tables (`forum_threads`,
 * `forum_replies`, `forum_subscriptions`) have row level security and no grant for the browser's
 * anon key, so nothing of the forum is public: no title, no excerpt, no count, no author.
 */

/** Fixed in code, one per thread. The database checks the same list (a new one is a migration). */
export const FORUM_CATEGORIES = [
  'spreading',
  'ideas',
  'vegan',
  'impact',
  'covid-conscious',
  'contributing',
  'using',
  'local',
] as const
export type ForumCategory = (typeof FORUM_CATEGORIES)[number]

export const isForumCategory = (value: unknown): value is ForumCategory =>
  (FORUM_CATEGORIES as readonly unknown[]).includes(value)

export type ForumCategoryInfo = {
  /** English name; the web translates it under `forum.category.<key>.name`. */
  name: string
  /** What the category holds, in one line (`forum.category.<key>.holds`). */
  holds: string
  /**
   * A space category exists only for the members of that space: it is not listed to anyone else,
   * its threads are in no list of theirs, and a thread's address answers as not found.
   */
  space?: SpaceSlug
}

export const FORUM_CATEGORY_INFO: Record<ForumCategory, ForumCategoryInfo> = {
  spreading: {
    name: 'Spreading Compass',
    holds: 'Places to post, wording that worked, what happened after a post',
  },
  using: {
    name: 'Using Compass well',
    holds: 'Bio feedback on request, first messages, search tips',
  },
  ideas: {
    name: 'Ideas',
    holds: 'What is not yet ready to be a proposal, compatibility questions to add',
  },
  vegan: {
    name: 'Vegan space',
    holds: 'New features, eligibility criteria',
    space: 'vegan',
  },
  impact: {
    name: 'Impact space',
    holds: 'New features, eligibility criteria',
    space: 'impact',
  },
  'covid-conscious': {
    name: 'Covid-conscious space',
    holds: 'New features, eligibility criteria',
    space: 'covid-conscious',
  },
  contributing: {name: 'Contributing', holds: 'Translations, code, design'},
  local: {name: 'Meetups and places', holds: 'Members near you, shared activities'},
}

/**
 * What this build knows of a category, or undefined for one added after it was built. An installed
 * app keeps this list for good and the API sends it the categories of today, so what reads a
 * category the API sent goes through here and not through `FORUM_CATEGORY_INFO[category]`
 * (docs/app-updates.md, "Values a build does not know").
 */
export const forumCategoryInfo = (category: string): ForumCategoryInfo | undefined =>
  (FORUM_CATEGORY_INFO as Partial<Record<string, ForumCategoryInfo>>)[category]

/** The space a category belongs to, or undefined for a category every member sees. */
export const forumCategorySpace = (category: ForumCategory) => forumCategoryInfo(category)?.space

/**
 * The categories a member sees: every general one, and the category of each space they are an
 * active member of. Admins see all of them, to act on a report.
 */
export const forumCategoriesFor = (spaces: readonly SpaceSlug[], isAdmin = false) =>
  FORUM_CATEGORIES.filter((category) => {
    const space = forumCategorySpace(category)
    return !space || isAdmin || spaces.includes(space)
  })

/**
 * The categories a member may start a thread or reply in. The same as those they see, except for a
 * member who chose "only my spaces" (docs/spaces.md §3): a post is a list their name appears in, so
 * they post only in the categories of their own spaces, where every reader shares a space with them.
 */
export const forumPostableCategoriesFor = (
  spaces: readonly SpaceSlug[],
  spaceOnly: boolean,
  isAdmin = false,
) =>
  forumCategoriesFor(spaces, isAdmin).filter((category) => {
    if (!spaceOnly) return true
    const space = forumCategorySpace(category)
    return !!space && spaces.includes(space)
  })

/** A thread's title, in characters. */
export const MAX_FORUM_TITLE_LENGTH = 120
/** The text of a thread's body, in characters, as the editor counts them. */
export const MAX_FORUM_THREAD_LENGTH = 10000
/** The text of a reply, in characters. */
export const MAX_FORUM_REPLY_LENGTH = 5000
/** The stored rich-text document, as JSON: the text cap above, plus room for marks and links. */
export const MAX_FORUM_JSON_LENGTH = 60000

/** New threads a member may start in 24 hours, on top of the per-minute limit of every write. */
export const MAX_FORUM_THREADS_PER_DAY = 10
/**
 * A member who joined less than this many days ago may start one thread in 24 hours (Martin,
 * 2026-12-05), and post `MAX_FORUM_REPLIES_PER_DAY_NEW_MEMBER` replies.
 */
export const FORUM_NEW_MEMBER_DAYS = 7
export const MAX_FORUM_THREADS_PER_DAY_NEW_MEMBER = 1
/** How many threads a member who joined at `joinedTime` (ms) may start in 24 hours. */
export const maxForumThreadsPerDay = (joinedTime: number, now = Date.now()) =>
  now - joinedTime < FORUM_NEW_MEMBER_DAYS * DAY_MS
    ? MAX_FORUM_THREADS_PER_DAY_NEW_MEMBER
    : MAX_FORUM_THREADS_PER_DAY
/** Replies a member may post in 24 hours. */
export const MAX_FORUM_REPLIES_PER_DAY = 100
/**
 * And in their first `FORUM_NEW_MEMBER_DAYS`: enough to take part in several threads, and a ceiling
 * on what an account made to flood the forum can post before a moderator is awake
 * (docs/automatic-moderation.md).
 */
export const MAX_FORUM_REPLIES_PER_DAY_NEW_MEMBER = 10
/** How many replies a member who joined at `joinedTime` (ms) may post in 24 hours. */
export const maxForumRepliesPerDay = (joinedTime: number, now = Date.now()) =>
  now - joinedTime < FORUM_NEW_MEMBER_DAYS * DAY_MS
    ? MAX_FORUM_REPLIES_PER_DAY_NEW_MEMBER
    : MAX_FORUM_REPLIES_PER_DAY

/**
 * A thread or a reply this many different established members have reported is hidden until a
 * moderator restores or removes it (`hideForumPostIfReportedEnough`). Lower than what holds an
 * account: hiding one post is undone in one click and takes nothing else from its author.
 * "Established" is `REPORTER_MIN_ACCOUNT_AGE_DAYS` in `common/src/moderation/ban.ts`.
 */
export const FORUM_REPORTERS_TO_HIDE = 2

/** At most one notification per thread per member in this many hours, as for proposals. */
export const FORUM_NOTIFICATION_THROTTLE_HOURS = 24

/** How many threads `/forum` asks for at a time; "Load more" asks again with a larger limit. */
export const FORUM_THREADS_PAGE_SIZE = 50

/** The author of a post. Null when the account has since been deleted. */
export type ForumAuthor = {
  id: string
  name: string
  username: string
  avatarUrl?: string
}

/** A thread as the list shows it. Times are milliseconds since the epoch. */
export type ForumThreadSummary = {
  id: number
  category: ForumCategory
  /** Null when a moderator removed the thread and the reader is not an admin. */
  title: string | null
  author: ForumAuthor | null
  createdTime: number
  editedTime: number | null
  lastActivityTime: number
  /** Replies that are not removed. */
  replyCount: number
  hidden: boolean
  /**
   * Hidden by reports and not yet read by a moderator: the page then says "Hidden after reports"
   * where it would say "Removed by a moderator". Absent from an API older than 1.125.0.
   */
  hiddenByReports?: boolean
  locked: boolean
}

/** A thread as its own page shows it. */
export type ForumThread = ForumThreadSummary & {
  /** Null when a moderator removed the thread and the reader is not an admin. */
  content: JSONContent | null
}

export type ForumReply = {
  id: number
  threadId: number
  author: ForumAuthor | null
  createdTime: number
  editedTime: number | null
  /** Null when a moderator removed the reply and the reader is not an admin. */
  content: JSONContent | null
  hidden: boolean
  /** As on a thread: hidden by reports, and no moderator has read it yet. */
  hiddenByReports?: boolean
}

/**
 * Why the reader cannot reply to a thread, when they cannot:
 * - `locked`: a moderator closed it to new replies;
 * - `removed`: a moderator removed it;
 * - `space_only`: the reader chose "only my spaces", and this is not a category of their spaces;
 * - `restricted`: the account may not post (a flagged account).
 */
export type ForumCannotReplyReason = 'locked' | 'removed' | 'space_only' | 'restricted'

/** The `reports.content_type` of a report about a forum post. */
export const FORUM_REPORT_CONTENT_TYPES = ['forum_thread', 'forum_reply'] as const
export type ForumReportContentType = (typeof FORUM_REPORT_CONTENT_TYPES)[number]

/** The `reports.parent_type` of a report about a forum post; `parent_id` is then the thread's id. */
export const FORUM_REPORT_PARENT_TYPE = 'forum_thread'

/** The longest reason a member can give when reporting a post. */
export const MAX_FORUM_REPORT_LENGTH = 1000

/**
 * `reports.content_id` is the table's primary key, so it cannot be the post's id: a second report of
 * the same post would collide. It carries the post's id first, then a random part.
 */
export const forumReportContentId = (
  type: ForumReportContentType,
  postId: number,
  random: string,
) => `${type}_${postId}_${random}`

/** The post a forum report is about, read back from its row; undefined for any other report. */
export const forumPostOfReport = (row: {
  content_type: string
  content_id: string
  parent_type: string | null
  parent_id: string | null
}): {threadId: number; replyId: number | null} | undefined => {
  if (row.parent_type !== FORUM_REPORT_PARENT_TYPE) return undefined
  const threadId = Number(row.parent_id)
  if (!Number.isInteger(threadId)) return undefined
  if (row.content_type !== 'forum_reply') return {threadId, replyId: null}
  const replyId = Number(row.content_id.split('_')[2])
  return {threadId, replyId: Number.isInteger(replyId) ? replyId : null}
}

/** The address of a thread, or of one reply in it. */
export const forumThreadHref = (threadId: number, replyId?: number | null) =>
  `/forum/${threadId}${replyId ? `#reply-${replyId}` : ''}`
