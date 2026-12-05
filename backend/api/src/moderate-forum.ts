import {throwErrorIfNotAdmin} from 'shared/helpers/auth'
import {createSupabaseDirectClient} from 'shared/supabase/init'
import {broadcastForumChanged} from 'shared/websockets/helpers'

import {APIErrors, APIHandler} from './helpers/endpoint'

/**
 * An admin hides, locks or moves a thread (docs/forum.md §6). A hidden thread is "Removed by a
 * moderator" to members, without its title or body; a locked one takes no new reply.
 */
export const moderateForumThread: APIHandler<'moderate-forum-thread'> = async (props, auth) => {
  await throwErrorIfNotAdmin(auth.uid)
  const {id, hidden, locked, category} = props
  if (hidden === undefined && locked === undefined && category === undefined) {
    throw APIErrors.badRequest('Nothing to change')
  }
  const pg = createSupabaseDirectClient()
  const row = await pg.oneOrNone<{id: number}>(
    `update forum_threads
     set hidden = coalesce($(hidden), hidden),
         locked = coalesce($(locked), locked),
         category = coalesce($(category), category)
     where id = $(id)
     returning id`,
    {id, hidden: hidden ?? null, locked: locked ?? null, category: category ?? null},
  )
  if (!row) throw APIErrors.notFound('Thread not found')
  broadcastForumChanged()
  return {success: true}
}

/** An admin hides or restores a reply (docs/forum.md §6). */
export const moderateForumReply: APIHandler<'moderate-forum-reply'> = async (
  {id, hidden},
  auth,
) => {
  await throwErrorIfNotAdmin(auth.uid)
  const pg = createSupabaseDirectClient()
  const row = await pg.oneOrNone<{id: number}>(
    `update forum_replies set hidden = $(hidden) where id = $(id) returning id`,
    {id, hidden},
  )
  if (!row) throw APIErrors.notFound('Reply not found')
  broadcastForumChanged()
  return {success: true}
}
