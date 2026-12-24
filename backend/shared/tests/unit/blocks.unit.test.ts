import {
  blockedBetweenSql,
  deleteBlock,
  getBlockedAmong,
  getBlockedEitherWay,
  getBlockLists,
  hasBlockWithin,
  insertBlock,
} from 'shared/supabase/blocks'
import {pgp} from 'shared/supabase/init'

/**
 * A client that answers every query with `rows` and keeps the SQL it was sent, values written in,
 * as Postgres would receive it. Whether that SQL finds the right rows is the integration test's
 * question (backend/api/tests/integration/blocks.integration.test.ts); these check what is asked.
 */
const fakePg = (rows: unknown[] = []) => {
  const sent: string[] = []
  const answer = (pick: (rows: unknown[]) => unknown) => async (query: string, values: unknown) => {
    sent.push(pgp.as.format(query, values).replace(/\s+/g, ' ').trim())
    return pick(rows)
  }
  const pg = {
    manyOrNone: jest.fn(answer((r) => r)),
    oneOrNone: jest.fn(answer((r) => r[0] ?? null)),
    one: jest.fn(answer((r) => r[0])),
    map: jest.fn(async (query: string, values: unknown, fn: (row: any) => unknown) => {
      sent.push(pgp.as.format(query, values).replace(/\s+/g, ' ').trim())
      return rows.map(fn)
    }),
  }
  return {pg: pg as any, sent}
}

describe('blockedBetweenSql', () => {
  it('tests the pair in both directions, each side being an index lookup', () => {
    const sql = pgp.as
      .format(`select 1 from profiles p where not ${blockedBetweenSql('$(userId)', 'p.user_id')}`, {
        userId: 'me',
      })
      .replace(/\s+/g, ' ')

    expect(sql).toBe(
      `select 1 from profiles p where not exists ( select 1 from user_blocks ub ` +
        `where (ub.blocker_id = 'me' and ub.blocked_id = p.user_id) ` +
        `or (ub.blocker_id = p.user_id and ub.blocked_id = 'me') )`,
    )
  })
})

describe('getBlockLists', () => {
  it('sorts the rows that name the member into who they blocked and who blocked them', async () => {
    const {pg, sent} = fakePg([
      {blocker_id: 'me', blocked_id: 'a'},
      {blocker_id: 'b', blocked_id: 'me'},
      {blocker_id: 'me', blocked_id: 'c'},
      // Each blocked the other: one row each way, so the member is on both lists.
      {blocker_id: 'c', blocked_id: 'me'},
    ])

    expect(await getBlockLists(pg, 'me')).toEqual({
      blockedUserIds: ['a', 'c'],
      blockedByUserIds: ['b', 'c'],
    })
    expect(sent[0]).toContain(`where blocker_id = 'me' or blocked_id = 'me'`)
    expect(sent[0]).toContain('order by created_time')
  })

  it('gives two empty lists to a member with no block', async () => {
    const {pg} = fakePg([])

    expect(await getBlockLists(pg, 'me')).toEqual({blockedUserIds: [], blockedByUserIds: []})
  })
})

describe('getBlockedEitherWay', () => {
  it('asks for both sides of the member in one query', async () => {
    const {pg, sent} = fakePg([{id: 'a'}, {id: 'b'}])

    expect(await getBlockedEitherWay(pg, 'me')).toEqual(['a', 'b'])
    expect(sent).toHaveLength(1)
    expect(sent[0]).toBe(
      `select blocked_id as id from user_blocks where blocker_id = 'me' ` +
        `union select blocker_id as id from user_blocks where blocked_id = 'me'`,
    )
  })
})

describe('getBlockedAmong', () => {
  it('asks about the named members only, in both directions, in one query', async () => {
    const {pg, sent} = fakePg([{id: 'b'}])

    expect(await getBlockedAmong(pg, 'me', ['a', 'b'])).toEqual(['b'])
    expect(sent).toHaveLength(1)
    expect(sent[0]).toBe(
      `select blocked_id as id from user_blocks ` +
        `where blocker_id = 'me' and blocked_id = any (array['a','b']) ` +
        `union select blocker_id as id from user_blocks ` +
        `where blocked_id = 'me' and blocker_id = any (array['a','b'])`,
    )
  })

  it('asks nothing when nobody is named', async () => {
    const {pg, sent} = fakePg()

    expect(await getBlockedAmong(pg, 'me', [])).toEqual([])
    expect(sent).toEqual([])
  })
})

describe('hasBlockWithin', () => {
  it('asks whether anyone of the group blocked anyone else of it', async () => {
    const {pg, sent} = fakePg([{blocked: true}])

    expect(await hasBlockWithin(pg, ['a', 'b', 'c'])).toBe(true)
    expect(sent[0]).toContain(
      `where blocker_id = any (array['a','b','c']) and blocked_id = any (array['a','b','c'])`,
    )
  })

  it('asks nothing of a group of one', async () => {
    const {pg, sent} = fakePg()

    expect(await hasBlockWithin(pg, ['a'])).toBe(false)
    expect(sent).toEqual([])
  })
})

describe('insertBlock and deleteBlock', () => {
  it('insert one row, blocker first, and say whether it was new', async () => {
    const fresh = fakePg([{blocker_id: 'me'}])
    expect(await insertBlock(fresh.pg, 'me', 'other')).toBe(true)
    expect(fresh.sent[0]).toBe(
      `insert into user_blocks (blocker_id, blocked_id) values ('me', 'other') ` +
        `on conflict do nothing returning blocker_id`,
    )

    // `on conflict do nothing` returns no row for a block that was already there.
    const repeated = fakePg([])
    expect(await insertBlock(repeated.pg, 'me', 'other')).toBe(false)
  })

  it('delete the row of that direction only, and say whether there was one', async () => {
    const existing = fakePg([{blocker_id: 'me'}])
    expect(await deleteBlock(existing.pg, 'me', 'other')).toBe(true)
    expect(existing.sent[0]).toBe(
      `delete from user_blocks where blocker_id = 'me' and blocked_id = 'other' returning blocker_id`,
    )

    const none = fakePg([])
    expect(await deleteBlock(none.pg, 'me', 'other')).toBe(false)
  })
})
