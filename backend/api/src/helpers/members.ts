import {SupabaseDirectClient} from 'shared/supabase/init'

/**
 * SQL: who counts as a member of Compass. A profile that is neither paused (`disabled`) nor banned:
 * the people a member could come across. A profile not filled in yet still counts (it is a member
 * who has not written much), and so does one that is not looking for matches. An account with no
 * profile row is not counted: there is nobody to find. Nor is a demo account (`users.is_demo`,
 * docs/demo-account.md), which no member can come across. Written over `p` (profiles) and `u` (users).
 */
export const MEMBER_SQL = `p.disabled is not true and not u.is_banned_from_posting and not u.is_demo`
export const MEMBERS_FROM = `from profiles p
     join users u on u.id = p.user_id`

/**
 * The number of members of Compass right now, by the rule of /stats and the home page
 * (`MEMBER_SQL`), and whether `userId` is one of them. Read live, where /stats sits behind an
 * hour-long cache.
 */
export const countMembers = async (
  pg: SupabaseDirectClient,
  userId: string,
): Promise<{count: number; includesUser: boolean}> => {
  const row = await pg.one<{count: number; includes_user: boolean}>(
    `select count(*)::int as count,
            coalesce(bool_or(p.user_id = $(userId)), false) as includes_user
     ${MEMBERS_FROM}
     where ${MEMBER_SQL}`,
    {userId},
  )
  return {count: row.count, includesUser: row.includes_user}
}
