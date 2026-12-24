// An administrator finding and deleting someone else's account (docs/account-deletion.md), against
// real Postgres: the lookup's three keys, what the deletion removes and records, and the two
// accounts it refuses. Firebase is a fake that holds the logins each test gives it.
const logins = new Map<string, any>()
const notFound = () => Object.assign(new Error('no such login'), {code: 'auth/user-not-found'})
const fakeAuth = {
  getUser: jest.fn(async (uid: string) => {
    const login = logins.get(uid)
    if (!login) throw notFound()
    return login
  }),
  getUserByEmail: jest.fn(async (email: string) => {
    const login = [...logins.values()].find((l) => l.email?.toLowerCase() === email.toLowerCase())
    if (!login) throw notFound()
    return login
  }),
  deleteUser: jest.fn(async (uid: string) => {
    if (!logins.delete(uid)) throw notFound()
  }),
}
const fakeBucket = {
  getFiles: jest.fn(async () => [[]]),
  file: jest.fn(() => ({delete: jest.fn()})),
}
jest.mock('firebase-admin', () => ({auth: jest.fn(() => fakeAuth)}))
jest.mock('shared/firebase-utils', () => ({
  deleteUserFiles: jest.fn(),
  getBucket: jest.fn(() => fakeBucket),
}))

import {deleteAccountAdmin} from 'api/delete-account-admin'
import {findAccountAdmin} from 'api/find-account-admin'
import {AuthedUser} from 'api/helpers/endpoint'
import {ENV_CONFIG} from 'common/envs/constants'
import * as firebaseUtils from 'shared/firebase-utils'
import {findBannedEmail} from 'shared/moderation/banned-emails'

import {getTestDb, resetDb, seedUser} from './helpers/db'

const ADMIN = ENV_CONFIG.adminIds[0]
const MEMBER = 'member'
const OTHER = 'other'
const EMAIL = 'Nora@Example.com'

const asAdmin = {uid: ADMIN} as AuthedUser
const find = (query: string, auth = asAdmin) =>
  findAccountAdmin({query}, auth, {} as any) as Promise<{accounts: any[]}>
const remove = (userId: string, auth = asAdmin, props: object = {}) =>
  deleteAccountAdmin({userId, reason: 'member_request', ...props} as any, auth, {} as any)

const login = (uid: string, email: string, providerId = 'password') => ({
  uid,
  email,
  providerData: [{providerId}],
  metadata: {creationTime: 'Tue, 01 Sep 2026 10:00:00 GMT'},
})

async function seedWithEmail(id: string, email: string, user: Record<string, unknown> = {}) {
  await seedUser(id, {user})
  await getTestDb().none(
    `update private_users set data = data || jsonb_build_object('email', $2::text) where id = $1`,
    [id, email],
  )
  logins.set(id, login(id, email))
}

const count = async (sql: string, params: unknown[] = []) => {
  const {count} = await getTestDb().one(`select count(*)::int from ${sql}`, params)
  return count as number
}

beforeEach(async () => {
  await resetDb()
  logins.clear()
  jest.clearAllMocks()
  await seedUser(ADMIN)
  await seedWithEmail(MEMBER, EMAIL)
  await seedUser(OTHER)
})

describe('findAccountAdmin', () => {
  it('finds one account by its address, whatever the case, with what it holds', async () => {
    const pg = getTestDb()
    const {id: channelId} = await pg.one(
      `insert into private_user_message_channels default values returning id`,
    )
    await pg.none(
      `insert into private_user_message_channel_members (channel_id, user_id, role)
       values ($1, $2, 'creator'), ($1, $3, 'member')`,
      [channelId, MEMBER, OTHER],
    )
    await pg.none(
      `insert into private_user_messages (channel_id, user_id, visibility)
       values ($1, $2, 'private'), ($1, $2, 'private'), ($1, $3, 'private')`,
      [channelId, MEMBER, OTHER],
    )
    await pg.none(`insert into donations (user_id, amount_cents, admin_id) values ($1, 500, $2)`, [
      MEMBER,
      ADMIN,
    ])

    const {accounts} = await find('nora@example.COM')

    expect(accounts).toHaveLength(1)
    expect(accounts[0]).toMatchObject({
      id: MEMBER,
      hasAccount: true,
      username: `username_${MEMBER}`,
      email: EMAIL,
      hasLogin: true,
      signInProviders: ['password'],
      hasProfile: true,
      isBanned: false,
      messagesSent: 2,
      conversations: 1,
      donations: 1,
      blocked: null,
    })
  })

  it('finds the same account by username, with or without the @, and by id', async () => {
    for (const query of [`username_${MEMBER}`, `@USERNAME_${MEMBER}`, MEMBER]) {
      const {accounts} = await find(query)
      expect(accounts.map((a) => a.id)).toEqual([MEMBER])
    }
  })

  // `search-users` leaves both out, and an account someone asks to have removed may be either.
  it('finds a banned account and a paused one', async () => {
    const pg = getTestDb()
    await pg.none(
      `update users set is_banned_from_posting = true, ban_reason = 'confirmed_abuse' where id = $1`,
      [MEMBER],
    )
    await pg.none(`update profiles set disabled = true where user_id = $1`, [MEMBER])

    const {accounts} = await find(EMAIL)

    expect(accounts[0]).toMatchObject({id: MEMBER, isBanned: true, banReason: 'confirmed_abuse'})
  })

  it('says when the login is already gone', async () => {
    logins.delete(MEMBER)

    const {accounts} = await find(`username_${MEMBER}`)

    expect(accounts[0]).toMatchObject({id: MEMBER, hasLogin: false, signInProviders: []})
  })

  it('finds a login that never became an account, by address and by id', async () => {
    logins.set('unfinished', login('unfinished', 'half@example.com', 'google.com'))

    for (const query of ['half@example.com', 'unfinished']) {
      const {accounts} = await find(query)
      expect(accounts).toEqual([
        expect.objectContaining({
          id: 'unfinished',
          hasAccount: false,
          username: null,
          email: 'half@example.com',
          signInProviders: ['google.com'],
          createdTime: '2026-09-01T10:00:00.000Z',
        }),
      ])
    }
  })

  it('matches exactly: the start of a name finds nobody', async () => {
    expect((await find('username_mem')).accounts).toEqual([])
    expect((await find('nobody@example.com')).accounts).toEqual([])
  })

  it('says that an administrator will not be deleted', async () => {
    const {accounts} = await find(ADMIN)
    expect(accounts[0].blocked).toMatch(/administrator/)
  })

  it('is for administrators only', async () => {
    await expect(find(EMAIL, {uid: OTHER} as AuthedUser)).rejects.toMatchObject({code: 403})
  })
})

describe('deleteAccountAdmin', () => {
  it('removes the account, its files and its login, and keeps the reason', async () => {
    const res = await remove(MEMBER, asAdmin, {note: '  Asked by email on 24 December  '})

    expect(res).toEqual({deleted: 'account', username: `username_${MEMBER}`})
    expect(await count(`users where id = $1`, [MEMBER])).toBe(0)
    expect(await count(`private_users where id = $1`, [MEMBER])).toBe(0)
    expect(await count(`profiles where user_id = $1`, [MEMBER])).toBe(0)
    expect(firebaseUtils.deleteUserFiles).toHaveBeenCalledWith(`username_${MEMBER}`, MEMBER)
    expect(fakeAuth.deleteUser).toHaveBeenCalledWith(MEMBER)
    expect(await getTestDb().one(`select * from deleted_users`)).toMatchObject({
      username: `username_${MEMBER}`,
      reason_category: 'admin_member_request',
      reason_details: 'Asked by email on 24 December',
      follow_up_email: null,
    })
    // Nobody else.
    expect(await count(`users`)).toBe(2)
  })

  it('deletes an account whose login is already gone', async () => {
    logins.delete(MEMBER)

    await remove(MEMBER, asAdmin, {reason: 'test_account'})

    expect(await count(`users where id = $1`, [MEMBER])).toBe(0)
    expect(await getTestDb().one(`select reason_category from deleted_users`)).toEqual({
      reason_category: 'admin_test_account',
    })
  })

  // As when the account deletes itself: the ban is not cleared by having the account removed.
  it("keeps the fingerprint of a banned account's address", async () => {
    await getTestDb().none(
      `update users set is_banned_from_posting = true, ban_reason = 'confirmed_abuse' where id = $1`,
      [MEMBER],
    )

    await remove(MEMBER)

    expect(await findBannedEmail(getTestDb(), EMAIL)).toMatchObject({banReason: 'confirmed_abuse'})
  })

  it('deletes a login that never became an account, and says who did on its ledger row', async () => {
    logins.set('unfinished', login('unfinished', 'half@example.com'))

    const res = await remove('unfinished')

    expect(res).toEqual({deleted: 'login', username: null})
    expect(logins.has('unfinished')).toBe(false)
    expect(
      await getTestDb().one(
        `select delete_reason, deleted_at is not null as deleted from unfinished_signups
         where firebase_uid = 'unfinished'`,
      ),
    ).toEqual({delete_reason: 'admin', deleted: true})
    expect(await count(`deleted_users`)).toBe(0)
  })

  it("refuses an administrator's account, the caller's own included", async () => {
    await expect(remove(ADMIN)).rejects.toMatchObject({code: 403})
    expect(await count(`users where id = $1`, [ADMIN])).toBe(1)
  })

  it("refuses the store reviewers' account", async () => {
    await getTestDb().none(`update users set is_demo = true where id = $1`, [MEMBER])

    await expect(remove(MEMBER)).rejects.toMatchObject({code: 403})
    expect(await count(`users where id = $1`, [MEMBER])).toBe(1)
    expect(fakeAuth.deleteUser).not.toHaveBeenCalled()
  })

  it('answers 404 for an id that is nobody', async () => {
    await expect(remove('nobody')).rejects.toMatchObject({code: 404})
  })

  it('is for administrators only', async () => {
    await expect(remove(MEMBER, {uid: OTHER} as AuthedUser)).rejects.toMatchObject({code: 403})
    expect(await count(`users where id = $1`, [MEMBER])).toBe(1)
  })
})
