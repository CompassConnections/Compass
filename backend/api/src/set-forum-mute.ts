import {createSupabaseDirectClient} from 'shared/supabase/init'

import {APIHandler} from './helpers/endpoint'
import {getForumViewer, loadReadableThread} from './helpers/forum'

/**
 * Mutes or unmutes a thread's notifications (docs/forum.md §4), as `set-vote-mute` does for a
 * proposal. Through the thread's wall: muting a thread one may not read answers 404.
 */
export const setForumMute: APIHandler<'set-forum-mute'> = async ({threadId, muted}, auth) => {
  const pg = createSupabaseDirectClient()
  const viewer = await getForumViewer(pg, auth.uid)
  await loadReadableThread(pg, viewer, threadId)

  // Upserted rather than deleted on unmute: the row also carries the notification throttle.
  await pg.none(
    `insert into forum_subscriptions (user_id, thread_id, muted)
     values ($(userId), $(threadId), $(muted))
     on conflict (user_id, thread_id) do update set muted = excluded.muted`,
    {userId: auth.uid, threadId, muted},
  )
  return {muted}
}
