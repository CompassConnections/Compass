import {MAX_FORUM_REPLY_LENGTH} from 'common/forum'
import {createSupabaseDirectClient} from 'shared/supabase/init'
import {broadcastForumChanged} from 'shared/websockets/helpers'

import {APIErrors, APIHandler, assertCanWrite} from './helpers/endpoint'
import {assertPostSize, getForumViewer, hiddenPostRefusal, loadReadableReply} from './helpers/forum'

/** The author edits their reply; it is then marked as edited (docs/forum.md §3). */
export const editForumReply: APIHandler<'edit-forum-reply'> = async (props, auth) => {
  const pg = createSupabaseDirectClient()
  const viewer = await getForumViewer(pg, auth.uid)
  const {reply} = await loadReadableReply(pg, viewer, props.id)
  if (reply.user_id !== auth.uid) throw APIErrors.forbidden('You can only edit your own reply')
  if (reply.hidden) throw APIErrors.forbidden(hiddenPostRefusal(reply, 'reply'))
  assertCanWrite(viewer.user)
  assertPostSize(props.content, MAX_FORUM_REPLY_LENGTH)

  await pg.none(
    `update forum_replies set content = $(content), edited_time = now() where id = $(id)`,
    {id: props.id, content: props.content},
  )
  broadcastForumChanged()
  return {success: true}
}
