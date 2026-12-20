import {SupabaseDirectClient} from 'shared/supabase/init'

/**
 * The members among `recipientIds` whom `senderId` may not write to first, because they take first
 * messages only from members whose main photo is verified, and the sender's is not
 * (docs/photo-verification.md §5.2).
 *
 * A member's own switch counts only while their own main photo is verified: nobody asks of others
 * what they have not done. So it stops applying, without being turned off, the day they replace
 * their main photo with one that is not verified, and applies again once it is.
 *
 * Like `verifiedSendersOnlyAmong` (spaces) this runs one way, says nothing about finding, and is
 * for a *new* conversation only: the caller checks it after looking for one that already exists.
 */
export const verifiedPhotoSendersOnlyAmong = async (
  pg: SupabaseDirectClient,
  senderId: string,
  recipientIds: string[],
) => {
  const ids = recipientIds.filter((id) => id !== senderId)
  if (!ids.length) return []
  const rows = await pg.manyOrNone<{user_id: string}>(
    `select recipient.user_id
     from profiles recipient
     where recipient.user_id = any($(ids))
       and recipient.verified_photo_senders_only
       and recipient.pinned_url is not null
       and recipient.main_photo_verified_at is not null
       and not exists (
         select 1 from profiles sender
         where sender.user_id = $(senderId)
           and sender.pinned_url is not null
           and sender.main_photo_verified_at is not null
       )
     order by recipient.user_id`,
    {senderId, ids},
  )
  return rows.map((row) => row.user_id)
}
