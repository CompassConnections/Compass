import {createSupabaseDirectClient} from 'shared/supabase/init'
import {broadcastForumChanged} from 'shared/websockets/helpers'

import {APIErrors, APIHandler} from './helpers/endpoint'
import {getForumViewer, hiddenPostRefusal, loadReadableThread} from './helpers/forum'

/**
 * The author deletes their thread, while nobody else has replied to it (docs/forum.md §3): once
 * someone has, their reply hangs from it. Their own replies go with it. A thread a moderator removed
 * stays, for the report it may be attached to.
 */
export const deleteForumThread: APIHandler<'delete-forum-thread'> = async ({id}, auth) => {
  const pg = createSupabaseDirectClient()
  const viewer = await getForumViewer(pg, auth.uid)
  const thread = await loadReadableThread(pg, viewer, id)
  if (thread.user_id !== auth.uid) throw APIErrors.forbidden('You can only delete your own thread')
  if (thread.hidden) throw APIErrors.forbidden(hiddenPostRefusal(thread, 'thread'))

  // In one statement, so a reply arriving in between cannot be deleted with the thread.
  const deleted = await pg.oneOrNone<{id: number}>(
    `delete from forum_threads t
     where t.id = $(id) and t.user_id = $(userId)
       and not exists (select 1 from forum_replies r where r.thread_id = t.id and r.user_id is distinct from $(userId))
     returning t.id`,
    {id, userId: auth.uid},
  )
  if (!deleted) {
    throw APIErrors.forbidden('Others have replied to this thread, so it stays. You can edit it.')
  }
  broadcastForumChanged()
  return {success: true}
}
