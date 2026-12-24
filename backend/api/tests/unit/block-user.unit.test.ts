// The database client is faked, the SQL helpers are not: these tests read the SQL the handlers send.
// The file used to mock `shared/supabase/utils` as a whole, which made `FieldVal.arrayConcat(...)`
// return undefined on both sides of every comparison: it passed while naming the wrong field for
// the caller's row and the wrong helper for an unblock.
jest.mock('shared/supabase/init', () => ({
  ...jest.requireActual('shared/supabase/init'),
  createSupabaseDirectClient: jest.fn(),
}))
jest.mock('shared/websockets/helpers')

import {blockUser, unblockUser} from 'api/block-user'
import {AuthedUser} from 'api/helpers/endpoint'
import * as supabaseInit from 'shared/supabase/init'
import * as websocketHelpers from 'shared/websockets/helpers'

const ME = 'me'
const OTHER = 'other'
const auth = {uid: ME} as AuthedUser
const req = {} as any

const broadcast = websocketHelpers.broadcastUpdatedPrivateUser as jest.Mock

/**
 * A transaction that answers the state read with `rows` and records every write, as the SQL
 * Postgres would receive.
 */
const fakeDb = (rows: {id: string; blocked: boolean}[]) => {
  const writes: string[] = []
  const record = async (query: string, values?: unknown) => {
    writes.push(supabaseInit.pgp.as.format(query, values).replace(/\s+/g, ' ').trim())
    return {}
  }
  const tx = {
    manyOrNone: jest.fn(async () => rows),
    one: jest.fn(record),
    oneOrNone: jest.fn(record),
    none: jest.fn(record),
  }
  let committed = false
  const pg = {
    tx: jest.fn(async (cb: (t: typeof tx) => Promise<unknown>) => {
      const result = await cb(tx)
      committed = true
      return result
    }),
  }
  ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(pg)
  return {tx, writes, isCommitted: () => committed}
}

const notBlocked = [
  {id: ME, blocked: false},
  {id: OTHER, blocked: false},
]
const alreadyBlocked = [
  {id: ME, blocked: true},
  {id: OTHER, blocked: false},
]

beforeEach(() => {
  jest.clearAllMocks()
})

describe('blockUser', () => {
  it('reads where the two members stand first, locking both rows in the order of their ids', async () => {
    const {tx} = fakeDb(notBlocked)

    await blockUser({id: OTHER}, auth, req)

    const [query, values] = tx.manyOrNone.mock.calls[0] as unknown as [string, unknown]
    const sql = supabaseInit.pgp.as.format(query, values).replace(/\s+/g, ' ')
    // Whether the block exists is asked of the table, not of the list in the caller's record.
    expect(sql).toContain(
      `exists (select 1 from user_blocks where blocker_id = 'me' and blocked_id = 'other') as blocked`,
    )
    expect(sql).toContain(`where id in ('me', 'other') order by id for update`)
  })

  it('writes the block as one row, blocker first, which cannot exist twice', async () => {
    const {writes} = fakeDb(notBlocked)

    await blockUser({id: OTHER}, auth, req)

    expect(writes[0]).toContain(
      `insert into user_blocks (blocker_id, blocked_id) values ('me', 'other') on conflict do nothing`,
    )
  })

  it('still adds each member to the right list of the right row, as a set, for older releases', async () => {
    const {writes} = fakeDb(notBlocked)

    await blockUser({id: OTHER}, auth, req)

    expect(writes).toHaveLength(4)
    // The blocked member, on the caller's row. A copy already stored is taken out before the id is
    // appended, so the list cannot hold it twice.
    expect(writes[1]).toContain(
      `jsonb_build_object('blockedUserIds', (coalesce(data->'blockedUserIds', '[]'::jsonb) - array['other']::text[]) || '["other"]')`,
    )
    expect(writes[1]).toContain(`where "id" = 'me'`)
    // The caller, on the blocked member's row.
    expect(writes[2]).toContain(
      `jsonb_build_object('blockedByUserIds', (coalesce(data->'blockedByUserIds', '[]'::jsonb) - array['me']::text[]) || '["me"]')`,
    )
    expect(writes[2]).toContain(`where "id" = 'other'`)
    // And any approval between the two ends.
    expect(writes[3]).toContain('delete from profile_access')
    expect(writes[3]).toContain(`owner_id = 'me' and viewer_id = 'other'`)
  })

  it('tells both members to read their record again, once, after the block is committed', async () => {
    const {isCommitted} = fakeDb(notBlocked)
    const committedWhenSent: boolean[] = []
    broadcast.mockImplementation(() => committedWhenSent.push(isCommitted()))

    await blockUser({id: OTHER}, auth, req)

    expect(broadcast.mock.calls).toEqual([[ME], [OTHER]])
    expect(committedWhenSent).toEqual([true, true])
  })

  it('does nothing when the member is already blocked: no write, no message', async () => {
    const {writes} = fakeDb(alreadyBlocked)

    await expect(blockUser({id: OTHER}, auth, req)).resolves.toBeUndefined()

    expect(writes).toEqual([])
    expect(broadcast).not.toHaveBeenCalled()
  })

  it('answers 404 for a member who does not exist, and writes nothing', async () => {
    const {writes} = fakeDb([{id: ME, blocked: false}])

    await expect(blockUser({id: 'nobody'}, auth, req)).rejects.toMatchObject({code: 404})

    expect(writes).toEqual([])
    expect(broadcast).not.toHaveBeenCalled()
  })

  it('answers 401 for a login that has no account', async () => {
    const {writes} = fakeDb([{id: OTHER, blocked: false}])

    await expect(blockUser({id: OTHER}, auth, req)).rejects.toMatchObject({code: 401})

    expect(writes).toEqual([])
    expect(broadcast).not.toHaveBeenCalled()
  })

  it('refuses a block of oneself before reaching the database', async () => {
    fakeDb(notBlocked)

    await expect(blockUser({id: ME}, auth, req)).rejects.toThrow('You cannot block yourself')

    expect(supabaseInit.createSupabaseDirectClient).not.toHaveBeenCalled()
  })
})

describe('unblockUser', () => {
  it('deletes the row of the block, and takes each member off the right list of the right row', async () => {
    const {writes} = fakeDb(alreadyBlocked)

    await unblockUser({id: OTHER}, auth, req)

    // Unblocking gives nothing back: the approvals a block deleted stay deleted.
    expect(writes).toHaveLength(3)
    expect(writes[0]).toContain(
      `delete from user_blocks where blocker_id = 'me' and blocked_id = 'other'`,
    )
    expect(writes[1]).toContain(
      `jsonb_build_object('blockedUserIds', coalesce(data->'blockedUserIds','[]'::jsonb) - array['other']::text[])`,
    )
    expect(writes[1]).toContain(`where "id" = 'me'`)
    expect(writes[2]).toContain(
      `jsonb_build_object('blockedByUserIds', coalesce(data->'blockedByUserIds','[]'::jsonb) - array['me']::text[])`,
    )
    expect(writes[2]).toContain(`where "id" = 'other'`)
  })

  it('tells both members to read their record again, once, after the unblock is committed', async () => {
    const {isCommitted} = fakeDb(alreadyBlocked)
    const committedWhenSent: boolean[] = []
    broadcast.mockImplementation(() => committedWhenSent.push(isCommitted()))

    await unblockUser({id: OTHER}, auth, req)

    expect(broadcast.mock.calls).toEqual([[ME], [OTHER]])
    expect(committedWhenSent).toEqual([true, true])
  })

  it('does nothing when the member is not blocked: no write, no message', async () => {
    const {writes} = fakeDb(notBlocked)

    await expect(unblockUser({id: OTHER}, auth, req)).resolves.toBeUndefined()

    expect(writes).toEqual([])
    expect(broadcast).not.toHaveBeenCalled()
  })

  it('leaves alone the record of a member who has none', async () => {
    const {writes} = fakeDb([{id: ME, blocked: true}])

    await unblockUser({id: OTHER}, auth, req)

    expect(writes).toHaveLength(2)
    expect(writes[0]).toContain('delete from user_blocks')
    expect(writes[1]).toContain(`where "id" = 'me'`)
  })

  it('answers 401 for a login that has no account', async () => {
    const {writes} = fakeDb([])

    await expect(unblockUser({id: OTHER}, auth, req)).rejects.toMatchObject({code: 401})

    expect(writes).toEqual([])
  })
})
