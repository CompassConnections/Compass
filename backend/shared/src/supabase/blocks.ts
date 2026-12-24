import {type SupabaseDirectClient} from 'shared/supabase/init'

/**
 * Blocks between members (docs/blocks.md), read from `user_blocks`: one row per block, the pair
 * (`blocker_id`, `blocked_id`) being the primary key.
 *
 * Everything on the server that asks about a block goes through this file. The two lists of ids in
 * `private_users.data` (`blockedUserIds`, `blockedByUserIds`) are what blocks used to be; they are
 * still written for the releases that read them and are not read by anything here.
 *
 * A block is stored one way and enforced both ways: once either member has blocked the other,
 * neither sees nor reaches the other. So most of what follows asks "either way".
 */

/**
 * SQL test: a block stands between the two members, whoever blocked whom.
 *
 * `a` and `b` are the SQL for the two ids: a column of the current row (`p.user_id`) or a named
 * parameter of the query (`$(userId)`). They are our own text, never input.
 *
 * Each side is a lookup in an index (the primary key by blocker, `user_blocks_blocked_id_idx` by
 * blocked). With a member's id on one side and a column on the other, Postgres reads that member's
 * blocks once and filters the rows against them.
 */
export const blockedBetweenSql = (a: string, b: string) =>
  `exists (
      select 1 from user_blocks ub
      where (ub.blocker_id = ${a} and ub.blocked_id = ${b})
         or (ub.blocker_id = ${b} and ub.blocked_id = ${a})
    )`

export type BlockLists = {
  /** The members this one blocked, oldest block first. */
  blockedUserIds: string[]
  /** The members who blocked this one, oldest block first. */
  blockedByUserIds: string[]
}

/**
 * The two lists a member's own record carries to their browser (`me/private`, the data export): who
 * they blocked, and who blocked them. The web client and the installed apps read both off that
 * record, so its shape stays what it was when the lists were stored in it.
 */
export const getBlockLists = async (
  pg: SupabaseDirectClient,
  userId: string,
): Promise<BlockLists> => {
  const rows = await pg.manyOrNone<{blocker_id: string; blocked_id: string}>(
    `select blocker_id, blocked_id
     from user_blocks
     where blocker_id = $(userId) or blocked_id = $(userId)
     order by created_time, blocker_id, blocked_id`,
    {userId},
  )
  return {
    blockedUserIds: rows.filter((r) => r.blocker_id === userId).map((r) => r.blocked_id),
    blockedByUserIds: rows.filter((r) => r.blocked_id === userId).map((r) => r.blocker_id),
  }
}

/** Everyone on either side of a block with this member: the people they must not be shown. */
export const getBlockedEitherWay = async (
  pg: SupabaseDirectClient,
  userId: string,
): Promise<string[]> =>
  pg.map<string>(
    `select blocked_id as id from user_blocks where blocker_id = $(userId)
     union
     select blocker_id as id from user_blocks where blocked_id = $(userId)`,
    {userId},
    (r) => r.id,
  )

/** The members among `otherIds` on either side of a block with `userId`. One query, whatever the count. */
export const getBlockedAmong = async (
  pg: SupabaseDirectClient,
  userId: string,
  otherIds: string[],
): Promise<string[]> => {
  if (!otherIds.length) return []
  return pg.map<string>(
    `select blocked_id as id from user_blocks
     where blocker_id = $(userId) and blocked_id = any ($(otherIds))
     union
     select blocker_id as id from user_blocks
     where blocked_id = $(userId) and blocker_id = any ($(otherIds))`,
    {userId, otherIds},
    (r) => r.id,
  )
}

/** Whether any member of the group has blocked another member of it. */
export const hasBlockWithin = async (
  pg: SupabaseDirectClient,
  userIds: string[],
): Promise<boolean> => {
  if (userIds.length < 2) return false
  const {blocked} = await pg.one<{blocked: boolean}>(
    `select exists (
       select 1 from user_blocks
       where blocker_id = any ($(userIds)) and blocked_id = any ($(userIds))
     ) as blocked`,
    {userIds},
  )
  return blocked
}

/**
 * Records that `blockerId` blocked `blockedId`, and says whether that is news: `false` when the
 * block was already there, in which case nothing was written. Both must be members (a foreign key),
 * and not the same one (a check).
 */
export const insertBlock = async (
  pg: SupabaseDirectClient,
  blockerId: string,
  blockedId: string,
): Promise<boolean> => {
  const row = await pg.oneOrNone(
    `insert into user_blocks (blocker_id, blocked_id)
     values ($(blockerId), $(blockedId))
     on conflict do nothing
     returning blocker_id`,
    {blockerId, blockedId},
  )
  return !!row
}

/** Takes the block back, and says whether there was one. */
export const deleteBlock = async (
  pg: SupabaseDirectClient,
  blockerId: string,
  blockedId: string,
): Promise<boolean> => {
  const row = await pg.oneOrNone(
    `delete from user_blocks
     where blocker_id = $(blockerId) and blocked_id = $(blockedId)
     returning blocker_id`,
    {blockerId, blockedId},
  )
  return !!row
}
