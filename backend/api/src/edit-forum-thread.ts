import {MAX_FORUM_THREAD_LENGTH} from 'common/forum'
import {createSupabaseDirectClient} from 'shared/supabase/init'
import {broadcastForumChanged} from 'shared/websockets/helpers'

import {APIErrors, APIHandler, assertCanWrite} from './helpers/endpoint'
import {
  assertPostSize,
  getForumViewer,
  hiddenPostRefusal,
  loadReadableThread,
} from './helpers/forum'

/** The author edits their thread's title and body; it is then marked as edited (docs/forum.md §3). */
export const editForumThread: APIHandler<'edit-forum-thread'> = async (props, auth) => {
  const pg = createSupabaseDirectClient()
  const viewer = await getForumViewer(pg, auth.uid)
  const thread = await loadReadableThread(pg, viewer, props.id)
  if (thread.user_id !== auth.uid) throw APIErrors.forbidden('You can only edit your own thread')
  if (thread.hidden) throw APIErrors.forbidden(hiddenPostRefusal(thread, 'thread'))
  assertCanWrite(viewer.user)
  assertPostSize(props.content, MAX_FORUM_THREAD_LENGTH)

  await pg.none(
    `update forum_threads set title = $(title), content = $(content), edited_time = now()
     where id = $(id)`,
    {id: props.id, title: props.title.trim(), content: props.content},
  )
  broadcastForumChanged()
  return {success: true}
}
