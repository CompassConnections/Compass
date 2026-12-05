import {FORUM_THREADS_PAGE_SIZE, forumCategoriesFor} from 'common/forum'
import {createSupabaseDirectClient} from 'shared/supabase/init'

import {APIHandler} from './helpers/endpoint'
import {getForumViewer, THREAD_COLUMNS, type ThreadRow, toThread} from './helpers/forum'

/**
 * The list of `/forum`, by last activity (docs/forum.md §3). Only the categories the caller may read:
 * the general ones and those of their spaces, so a thread of a space category is in no list of a
 * member outside it. Removed threads are left out, except for admins. Titles, authors and counts, no
 * bodies.
 */
export const getForumThreads: APIHandler<'get-forum-threads'> = async (props, auth) => {
  const pg = createSupabaseDirectClient()
  const viewer = await getForumViewer(pg, auth.uid)

  // A category the caller cannot read lists nothing, as an empty category would.
  const categories = props.category
    ? viewer.categories.filter((category) => category === props.category)
    : viewer.categories
  const params = {
    categories,
    showHidden: viewer.isAdmin,
    limit: props.limit ?? FORUM_THREADS_PAGE_SIZE,
  }
  const filter = `t.category = any($(categories)) and ($(showHidden) or not t.hidden)`

  const [rows, counts] = await Promise.all([
    pg.manyOrNone<ThreadRow>(
      `select ${THREAD_COLUMNS}
       from forum_threads t
       left join users u on u.id = t.user_id
       where ${filter}
       order by t.last_activity_time desc, t.id desc
       limit $(limit)`,
      params,
    ),
    pg.one<{matching: number}>(
      `select count(*)::int as matching from forum_threads t where ${filter}`,
      params,
    ),
  ])

  return {
    // The list carries no bodies: the title is the permalink, and a body is read on its page.
    threads: rows.map((row) => {
      const {content: _content, ...summary} = toThread(row, viewer)
      return summary
    }),
    matching: counts.matching,
    categories: viewer.categories,
    postableCategories: viewer.postableCategories,
    memberCategories: forumCategoriesFor(viewer.spaces),
  }
}
