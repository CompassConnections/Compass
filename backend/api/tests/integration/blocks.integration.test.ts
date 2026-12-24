// Blocks, one row each in `user_blocks` (docs/blocks.md): the two endpoints, the lists `me/private`
// sends, the readers in each direction, and the trigger that carries over what a release from
// before the table still writes into `private_users.data`.
//
// What a block hides, endpoint by endpoint, is in profile-access.integration.test.ts.
import {blockUser, unblockUser} from 'api/block-user'
import {getCurrentPrivateUser} from 'api/get-current-private-user'
import {getProfiles} from 'api/get-profiles'
import {isBlockedBetween} from 'api/helpers/blocks'
import {AuthedUser} from 'api/helpers/endpoint'
import {
  getBlockedAmong,
  getBlockedEitherWay,
  getBlockLists,
  hasBlockWithin,
} from 'shared/supabase/blocks'
import {broadcastUpdatedPrivateUser} from 'shared/websockets/helpers'

import {getTestDb, resetDb, seedBlock, seedUser} from './helpers/db'

jest.mock('shared/websockets/helpers')

const A = 'anna'
const B = 'ben'
const C = 'cleo'

const as = (uid: string) => ({uid}) as AuthedUser
const call = (handler: any, props: unknown, uid: string) => handler(props, as(uid), {} as any)
const errorOf = (p: Promise<unknown>) => p.then(() => null).catch((e: any) => e)

const blockRows = () =>
  getTestDb().map(
    `select blocker_id, blocked_id from user_blocks order by blocker_id, blocked_id`,
    [],
    (r) => `${r.blocker_id}>${r.blocked_id}`,
  )

const storedLists = async (id: string) => {
  const {data} = await getTestDb().one(`select data from private_users where id = $1`, [id])
  return {blockedUserIds: data.blockedUserIds, blockedByUserIds: data.blockedByUserIds}
}

// `shortBio` lets in profiles without a full bio, which is all of these.
const searchAs = async (uid: string) => {
  const {profiles} = await call(getProfiles, {limit: 20, shortBio: true}, uid)
  return profiles.map((profile: any) => profile.user_id).sort()
}

const broadcast = broadcastUpdatedPrivateUser as jest.Mock

beforeEach(async () => {
  await resetDb()
  jest.clearAllMocks()
  for (const id of [A, B, C]) await seedUser(id)
})

describe('blocking', () => {
  it('stores one row, however many times the endpoint is called', async () => {
    for (let i = 0; i < 5; i++) await call(blockUser, {id: B}, A)

    expect(await blockRows()).toEqual([`${A}>${B}`])
    // The lists older releases read hold the id once too, on each side.
    expect(await storedLists(A)).toEqual({blockedUserIds: [B], blockedByUserIds: []})
    expect(await storedLists(B)).toEqual({blockedUserIds: [], blockedByUserIds: [A]})
    // And each member's browser was told once, by the call that changed something.
    expect(broadcast.mock.calls).toEqual([[A], [B]])
  })

  it('keeps the two directions apart: each member may block the other', async () => {
    await call(blockUser, {id: B}, A)
    await call(blockUser, {id: A}, B)

    expect(await blockRows()).toEqual([`${A}>${B}`, `${B}>${A}`])

    await call(unblockUser, {id: B}, A)

    // Ben's block of Anna stands, so the two still cannot reach each other.
    expect(await blockRows()).toEqual([`${B}>${A}`])
    expect(await isBlockedBetween(A, [B])).toBe(true)
  })

  it('answers 404 for a member who does not exist, and stores nothing', async () => {
    expect((await errorOf(call(blockUser, {id: 'nobody'}, A))).code).toBe(404)

    expect(await blockRows()).toEqual([])
    expect(await storedLists(A)).toEqual({blockedUserIds: [], blockedByUserIds: []})
    expect(broadcast).not.toHaveBeenCalled()
  })

  it('answers 401 for a login with no account, and 400 for a block of oneself', async () => {
    expect((await errorOf(call(blockUser, {id: A}, 'no-account'))).code).toBe(401)
    expect((await errorOf(call(blockUser, {id: A}, A))).code).toBe(400)

    expect(await blockRows()).toEqual([])
  })

  it('ends the approvals between the two, once', async () => {
    await getTestDb().none(
      `insert into profile_access (owner_id, viewer_id, status) values ($1, $2, 'approved')`,
      [A, B],
    )

    await call(blockUser, {id: B}, A)

    expect(await getTestDb().manyOrNone(`select 1 from profile_access`)).toEqual([])
  })
})

describe('unblocking', () => {
  it('removes the row and the entries of both lists', async () => {
    await call(blockUser, {id: B}, A)
    broadcast.mockClear()

    await call(unblockUser, {id: B}, A)

    expect(await blockRows()).toEqual([])
    expect(await storedLists(A)).toEqual({blockedUserIds: [], blockedByUserIds: []})
    expect(await storedLists(B)).toEqual({blockedUserIds: [], blockedByUserIds: []})
    expect(broadcast.mock.calls).toEqual([[A], [B]])
  })

  it('does nothing, and tells nobody, when there is no block', async () => {
    await call(unblockUser, {id: B}, A)
    await call(unblockUser, {id: 'nobody'}, A)

    expect(await blockRows()).toEqual([])
    expect(broadcast).not.toHaveBeenCalled()
  })

  it('does not lift the block the other member made', async () => {
    await call(blockUser, {id: A}, B)

    await call(unblockUser, {id: B}, A)

    expect(await blockRows()).toEqual([`${B}>${A}`])
  })
})

describe('what a member is sent about their blocks (me/private)', () => {
  it('lists who they blocked and who blocked them, from the table', async () => {
    await call(blockUser, {id: B}, A)
    await call(blockUser, {id: A}, C)

    const anna = await call(getCurrentPrivateUser, {}, A)
    expect(anna.blockedUserIds).toEqual([B])
    expect(anna.blockedByUserIds).toEqual([C])

    const ben = await call(getCurrentPrivateUser, {}, B)
    expect(ben.blockedUserIds).toEqual([])
    expect(ben.blockedByUserIds).toEqual([A])
  })

  it('goes by the table when the stored lists say something else', async () => {
    // What an older release could leave in the record: a member blocked many times over, an
    // account that is gone, and a mirror entry nobody wrote the other side of.
    await getTestDb().none(
      `update private_users
       set data = data || '{"blockedUserIds": ["gone"], "blockedByUserIds": ["cleo", "cleo"]}'::jsonb
       where id = $1`,
      [A],
    )
    await seedBlock(A, B)

    const anna = await call(getCurrentPrivateUser, {}, A)

    expect(anna.blockedUserIds).toEqual([B])
    expect(anna.blockedByUserIds).toEqual([])
  })
})

describe('readers, in each direction', () => {
  describe.each([
    ['the member blocked the other', A, B],
    ['the other blocked the member', B, A],
  ])('when %s', (_name, blocker, blocked) => {
    beforeEach(() => seedBlock(blocker, blocked))

    it('the guard of every write refuses, both ways', async () => {
      expect(await isBlockedBetween(A, [B])).toBe(true)
      expect(await isBlockedBetween(B, [A])).toBe(true)
      expect(await isBlockedBetween(A, [C])).toBe(false)
      expect(await isBlockedBetween(C, [A, B])).toBe(false)
    })

    it('the search leaves each out of the other’s results', async () => {
      expect(await searchAs(A)).toEqual([C])
      expect(await searchAs(B)).toEqual([C])
      expect(await searchAs(C)).toEqual([A, B])
    })

    it('the helpers name the other member, and only them', async () => {
      const pg = getTestDb()
      expect(await getBlockedEitherWay(pg, A)).toEqual([B])
      expect(await getBlockedEitherWay(pg, B)).toEqual([A])
      expect(await getBlockedEitherWay(pg, C)).toEqual([])
      expect(await getBlockedAmong(pg, A, [B, C])).toEqual([B])
      expect(await getBlockedAmong(pg, A, [C])).toEqual([])
      expect(await hasBlockWithin(pg, [A, B, C])).toBe(true)
      expect(await hasBlockWithin(pg, [A, C])).toBe(false)
      expect(await getBlockLists(pg, blocker)).toEqual({
        blockedUserIds: [blocked],
        blockedByUserIds: [],
      })
      expect(await getBlockLists(pg, blocked)).toEqual({
        blockedUserIds: [],
        blockedByUserIds: [blocker],
      })
    })
  })
})

describe('the table itself', () => {
  it('refuses a second copy, a block of oneself and a member who does not exist', async () => {
    const pg = getTestDb()
    const insert = (blocker: string, blocked: string) =>
      pg.none(`insert into user_blocks (blocker_id, blocked_id) values ($1, $2)`, [
        blocker,
        blocked,
      ])

    await insert(A, B)

    expect((await errorOf(insert(A, B))).constraint).toBe('user_blocks_pkey')
    expect((await errorOf(insert(A, A))).constraint).toBe('user_blocks_not_self')
    expect((await errorOf(insert(A, 'nobody'))).constraint).toBe('user_blocks_blocked_id_fkey')
  })

  it('loses a member’s blocks, made and received, with their account', async () => {
    await seedBlock(A, B)
    await seedBlock(B, C)
    await seedBlock(C, A)

    await getTestDb().none(`delete from users where id = $1`, [B])

    expect(await blockRows()).toEqual([`${C}>${A}`])
  })
})

// A release from before the table knows only the two lists in `private_users.data`. One runs
// against this schema between the migration and the deploy, next to the new one while a deploy
// rolls out, and after a rollback. These are its writes, as `FieldVal.arrayConcat` and
// `arrayRemove` sent them.
describe('writes of a release from before the table (the trigger)', () => {
  const oldBlock = async (blocker: string, blocked: string) => {
    const pg = getTestDb()
    await pg.none(
      `update private_users set data = data
         || jsonb_build_object('blockedUserIds', coalesce(data->'blockedUserIds', '[]'::jsonb) || $2:json)
       where id = $1`,
      [blocker, [blocked]],
    )
    await pg.none(
      `update private_users set data = data
         || jsonb_build_object('blockedByUserIds', coalesce(data->'blockedByUserIds', '[]'::jsonb) || $2:json)
       where id = $1`,
      [blocked, [blocker]],
    )
  }
  const oldUnblock = async (blocker: string, blocked: string) => {
    const pg = getTestDb()
    await pg.none(
      `update private_users set data = data
         || jsonb_build_object('blockedUserIds', coalesce(data->'blockedUserIds','[]'::jsonb) - array[$2]::text[])
       where id = $1`,
      [blocker, blocked],
    )
    await pg.none(
      `update private_users set data = data
         || jsonb_build_object('blockedByUserIds', coalesce(data->'blockedByUserIds','[]'::jsonb) - array[$2]::text[])
       where id = $1`,
      [blocked, blocker],
    )
  }

  it('reach the table: a block becomes one row, however often it is repeated', async () => {
    await oldBlock(A, B)
    await oldBlock(A, B)
    await oldBlock(A, B)

    expect(await blockRows()).toEqual([`${A}>${B}`])
    expect(await isBlockedBetween(B, [A])).toBe(true)
    expect(await searchAs(A)).toEqual([C])
  })

  it('reach the table: an unblock removes the row', async () => {
    await oldBlock(A, B)
    await oldBlock(A, C)

    await oldUnblock(A, B)

    expect(await blockRows()).toEqual([`${A}>${C}`])
  })

  it('can be undone by the new release, and the other way round', async () => {
    await oldBlock(A, B)
    await call(unblockUser, {id: B}, A)
    expect(await blockRows()).toEqual([])
    expect(await storedLists(A)).toEqual({blockedUserIds: [], blockedByUserIds: []})

    await call(blockUser, {id: B}, A)
    await oldUnblock(A, B)
    expect(await blockRows()).toEqual([])
  })

  it('skip an id that is not a member, or the member’s own', async () => {
    await getTestDb().none(`update private_users set data = data || $2::jsonb where id = $1`, [
      A,
      JSON.stringify({blockedUserIds: ['gone', A, B]}),
    ])

    expect(await blockRows()).toEqual([`${A}>${B}`])
  })

  it('leave alone a row the list never held, and every other change of the record', async () => {
    // Made by the new release without the list, as it will be once the lists are no longer written.
    await seedBlock(A, B)

    await getTestDb().none(
      `update private_users set data = data || '{"locale": "fr"}'::jsonb where id = $1`,
      [A],
    )
    await oldBlock(A, C)
    await oldUnblock(A, C)

    expect(await blockRows()).toEqual([`${A}>${B}`])
  })
})
