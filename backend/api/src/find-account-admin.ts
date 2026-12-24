import {type AdminAccountSummary} from 'common/deletion'
import {type UserRecord} from 'firebase-admin/auth'
import {uniq} from 'lodash'
import {throwErrorIfNotAdmin} from 'shared/helpers/auth'
import {createSupabaseDirectClient} from 'shared/supabase/init'

import {adminDeletionBlock, findLogin} from './helpers/admin-accounts'
import {type APIHandler} from './helpers/endpoint'

/** More than this for one address or one name is not a lookup any more. */
const MAX_MATCHES = 10

type AccountRow = {
  id: string
  name: string
  username: string
  avatar_url: string | null
  created_time: Date
  is_banned_from_posting: boolean
  ban_reason: string | null
  is_demo: boolean
  email: string | null
  last_online_time: Date | null
  has_profile: boolean
  messages_sent: number
  conversations: number
  donations: number
}

/**
 * Finds the account an administrator is about to delete at `/admin/delete-account`
 * (docs/account-deletion.md): by email address, by username or by user id, and exactly.
 *
 * Exact, where `search-users` matches the start of a name: what comes next cannot be undone, so a
 * near match is worse than none. And unlike `search-users`, it finds banned and paused accounts,
 * and a login whose owner never filled the profile form: an address someone asks to have removed
 * may lead to any of them.
 *
 * An address is looked up twice, in `private_users` and in Firebase, because the two can differ
 * (a login whose address was changed) and because a login without an account is only in Firebase.
 */
export const findAccountAdmin: APIHandler<'find-account-admin'> = async ({query}, auth) => {
  await throwErrorIfNotAdmin(auth.uid)
  const pg = createSupabaseDirectClient()

  // "@name", as a username is written on a profile.
  const q = query.trim().replace(/^@/, '')
  const logins = new Map<string, UserRecord>()
  let ids: string[]

  if (q.includes('@')) {
    ids = await pg.map(
      `select id from private_users where lower(data ->> 'email') = lower($(q)) limit $(max)`,
      {q, max: MAX_MATCHES},
      (r) => r.id as string,
    )
    const login = await findLogin({email: q})
    if (login) {
      logins.set(login.uid, login)
      ids = uniq([...ids, login.uid])
    }
  } else {
    ids = await pg.map(
      `select id from users where id = $(q) or lower(username) = lower($(q)) limit $(max)`,
      {q, max: MAX_MATCHES},
      (r) => r.id as string,
    )
    // An id with no account: a login that never became one.
    if (ids.length === 0) {
      const login = await findLogin({uid: q})
      if (login) {
        logins.set(login.uid, login)
        ids = [login.uid]
      }
    }
  }
  if (ids.length === 0) return {accounts: []}

  const rows = await pg.manyOrNone<AccountRow>(
    `select u.id, u.name, u.username, u.avatar_url, u.created_time,
            u.is_banned_from_posting, u.ban_reason, u.is_demo,
            pu.data ->> 'email' as email,
            ua.last_online_time,
            exists (select 1 from profiles p where p.user_id = u.id) as has_profile,
            (select count(*)::int from private_user_messages m where m.user_id = u.id) as messages_sent,
            (select count(*)::int from private_user_message_channel_members cm
             where cm.user_id = u.id) as conversations,
            (select count(*)::int from donations d where d.user_id = u.id) as donations
     from users u
            left join private_users pu on pu.id = u.id
            left join user_activity ua on ua.user_id = u.id
     where u.id = any ($(ids))
     order by u.created_time`,
    {ids},
  )

  await Promise.all(
    ids
      .filter((id) => !logins.has(id))
      .map(async (id) => {
        const login = await findLogin({uid: id})
        if (login) logins.set(id, login)
      }),
  )

  const accounts: AdminAccountSummary[] = rows.map((row) => {
    const login = logins.get(row.id)
    return {
      id: row.id,
      hasAccount: true,
      name: row.name,
      username: row.username,
      avatarUrl: row.avatar_url,
      email: row.email ?? login?.email ?? null,
      createdTime: row.created_time.toISOString(),
      lastOnlineTime: row.last_online_time?.toISOString() ?? null,
      hasLogin: !!login,
      signInProviders: signInProviders(login),
      hasProfile: row.has_profile,
      isBanned: row.is_banned_from_posting,
      banReason: row.ban_reason,
      messagesSent: row.messages_sent,
      conversations: row.conversations,
      donations: row.donations,
      blocked: adminDeletionBlock({id: row.id, isDemo: row.is_demo}),
    }
  })

  // What is left has a login and no account.
  const withAccount = new Set(rows.map((row) => row.id))
  for (const [id, login] of logins) {
    if (withAccount.has(id)) continue
    accounts.push({
      id,
      hasAccount: false,
      name: login.displayName ?? null,
      username: null,
      avatarUrl: null,
      email: login.email ?? null,
      createdTime: login.metadata.creationTime
        ? new Date(login.metadata.creationTime).toISOString()
        : null,
      lastOnlineTime: null,
      hasLogin: true,
      signInProviders: signInProviders(login),
      hasProfile: false,
      isBanned: false,
      banReason: null,
      messagesSent: 0,
      conversations: 0,
      donations: 0,
      blocked: adminDeletionBlock({id}),
    })
  }

  return {accounts}
}

const signInProviders = (login: UserRecord | undefined) =>
  uniq((login?.providerData ?? []).map((p) => p.providerId))
