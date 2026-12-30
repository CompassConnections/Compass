import {DELETED_ACCOUNTS_PAGE_SIZE, DeletedAccount} from 'common/deletion'
import {throwErrorIfNotAdmin} from 'shared/helpers/auth'
import {createSupabaseDirectClient} from 'shared/supabase/init'

import {APIHandler} from './helpers/endpoint'

type DeletedAccountRow = {
  id: string
  deleted_time: Date
  username: string | null
  reason_category: string | null
  reason_details: string | null
  follow_up_requested: boolean
  follow_up_sent_time: Date | null
}

/**
 * The rows of `deleted_users`, newest first, for `/admin/deleted-accounts`
 * (docs/account-deletion.md): what an account was called, the reason picked in the leaving survey
 * and what was written under it, and when.
 *
 * Admins only, not mods: the details are free text written by someone who has left. The address
 * kept for the follow-up email is not selected, only whether one was asked for: it is held for that
 * single message.
 */
export const getDeletedAccounts: APIHandler<'get-deleted-accounts'> = async (props, auth) => {
  await throwErrorIfNotAdmin(auth.uid)

  const pg = createSupabaseDirectClient()
  const limit = props.limit ?? DELETED_ACCOUNTS_PAGE_SIZE

  const [rows, counts] = await Promise.all([
    pg.manyOrNone<DeletedAccountRow>(
      `select id,
              deleted_time,
              username,
              reason_category,
              reason_details,
              (follow_up_email is not null or follow_up_sent_time is not null) as follow_up_requested,
              follow_up_sent_time
       from deleted_users
       order by deleted_time desc, id desc
       limit $(limit)`,
      {limit},
    ),
    pg.one<{total: number; last_30_days: number}>(
      `select count(*)::int as total,
              (count(*) filter (where deleted_time > now() - interval '30 days'))::int as last_30_days
       from deleted_users`,
    ),
  ])

  return {
    accounts: rows.map(toDeletedAccount),
    total: counts.total,
    last30Days: counts.last_30_days,
  }
}

function toDeletedAccount(row: DeletedAccountRow): DeletedAccount {
  return {
    id: row.id,
    deletedTime: new Date(row.deleted_time).valueOf(),
    username: row.username,
    reasonCategory: row.reason_category,
    // The survey sends an empty string when the box was left empty.
    reasonDetails: row.reason_details?.trim() || null,
    followUpRequested: row.follow_up_requested,
    followUpSentTime: row.follow_up_sent_time ? new Date(row.follow_up_sent_time).valueOf() : null,
  }
}
