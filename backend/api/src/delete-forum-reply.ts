import {createSupabaseDirectClient} from 'shared/supabase/init'
import {broadcastForumChanged} from 'shared/websockets/helpers'

import {APIErrors, APIHandler} from './helpers/endpoint'
import {getForumViewer, hiddenPostRefusal, loadReadableReply} from './helpers/forum'

/**
 * The author deletes their reply (docs/forum.md §3). A reply a moderator removed stays, for the
 * report it may be attached to.
 */
export const deleteForumReply: APIHandler<'delete-forum-reply'> = async ({id}, auth) => {
  const pg = createSupabaseDirectClient()
  const viewer = await getForumViewer(pg, auth.uid)
  const {reply} = await loadReadableReply(pg, viewer, id)
  if (reply.user_id !== auth.uid) throw APIErrors.forbidden('You can only delete your own reply')
  if (reply.hidden) throw APIErrors.forbidden(hiddenPostRefusal(reply, 'reply'))

  await pg.none(`delete from forum_replies where id = $(id) and user_id = $(userId)`, {
    id,
    userId: auth.uid,
  })
  broadcastForumChanged()
  return {success: true}
}
