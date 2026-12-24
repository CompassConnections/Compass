// An administrator deleting someone else's account (docs/account-deletion.md), against real
// Postgres: what the deletion removes and records, and the two accounts it refuses.
const deleteUser = jest.fn()
jest.mock('firebase-admin', () => ({
  auth: jest.fn(() => ({deleteUser, getUser: jest.fn(async () => ({}))})),
}))
jest.mock('shared/firebase-utils', () => ({deleteUserFiles: jest.fn()}))

import {deleteAccountAdmin} from 'api/delete-account-admin'
import {AuthedUser} from 'api/helpers/endpoint'
import {ENV_CONFIG} from 'common/envs/constants'
import * as firebaseUtils from 'shared/firebase-utils'
import {findBannedEmail} from 'shared/moderation/banned-emails'

import {getTestDb, resetDb, seedUser} from './helpers/db'

const ADMIN = ENV_CONFIG.adminIds[0]
const MEMBER = 'member'
const OTHER = 'other'
const EMAIL = 'Nora@Example.com'

const remove = (userId: string, auth = {uid: ADMIN} as AuthedUser) =>
  deleteAccountAdmin({userId}, auth, {} as any)

const count = async (sql: string, params: unknown[] = []) => {
  const {count} = await getTestDb().one(`select count(*)::int from ${sql}`, params)
  return count as number
}

beforeEach(async () => {
  await resetDb()
  jest.clearAllMocks()
  await seedUser(ADMIN)
  await seedUser(MEMBER)
  await getTestDb().none(
    `update private_users set data = data || jsonb_build_object('email', $2::text) where id = $1`,
    [MEMBER, EMAIL],
  )
  await seedUser(OTHER)
})

describe('deleteAccountAdmin', () => {
  it('removes the account, its files and its login, and records who it was', async () => {
    const res = await remove(MEMBER)

    expect(res).toEqual({username: `username_${MEMBER}`})
    expect(await count(`users where id = $1`, [MEMBER])).toBe(0)
    expect(await count(`private_users where id = $1`, [MEMBER])).toBe(0)
    expect(await count(`profiles where user_id = $1`, [MEMBER])).toBe(0)
    expect(firebaseUtils.deleteUserFiles).toHaveBeenCalledWith(`username_${MEMBER}`, MEMBER)
    expect(deleteUser).toHaveBeenCalledWith(MEMBER)
    expect(await getTestDb().one(`select * from deleted_users`)).toMatchObject({
      username: `username_${MEMBER}`,
      reason_category: 'admin',
      reason_details: null,
      follow_up_email: null,
    })
    // Nobody else.
    expect(await count(`users`)).toBe(2)
  })

  // The case the feature is for: a test account nobody can sign in to any more.
  it('deletes an account whose login is already gone', async () => {
    deleteUser.mockRejectedValueOnce(
      Object.assign(new Error('no such login'), {code: 'auth/user-not-found'}),
    )
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})

    await remove(MEMBER)

    expect(await count(`users where id = $1`, [MEMBER])).toBe(0)
    errorSpy.mockRestore()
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

  it("refuses an administrator's account, the caller's own included", async () => {
    await expect(remove(ADMIN)).rejects.toMatchObject({code: 403})
    expect(await count(`users where id = $1`, [ADMIN])).toBe(1)
  })

  it("refuses the store reviewers' account", async () => {
    await getTestDb().none(`update users set is_demo = true where id = $1`, [MEMBER])

    await expect(remove(MEMBER)).rejects.toMatchObject({code: 403})
    expect(await count(`users where id = $1`, [MEMBER])).toBe(1)
    expect(deleteUser).not.toHaveBeenCalled()
  })

  it('answers 404 for an id that is nobody', async () => {
    await expect(remove('nobody')).rejects.toMatchObject({code: 404})
  })

  it('is for administrators only', async () => {
    await expect(remove(MEMBER, {uid: OTHER} as AuthedUser)).rejects.toMatchObject({code: 403})
    expect(await count(`users where id = $1`, [MEMBER])).toBe(1)
  })
})
