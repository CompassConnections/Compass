// A banned account that deletes itself (docs/automatic-moderation.md), against real Postgres: the
// fingerprint kept on deletion, what a signup with the same address finds, expiry, and what an unban
// clears. The fingerprint is the real keyed one, so the test also shows that no address is stored.
jest.mock('firebase-admin', () => ({
  auth: jest.fn(() => ({deleteUser: jest.fn(), getUser: jest.fn(async () => ({}))})),
}))
jest.mock('shared/firebase-utils', () => ({deleteUserFiles: jest.fn()}))
jest.mock('shared/helpers/auth', () => ({throwErrorIfNotMod: jest.fn()}))
jest.mock('shared/analytics', () => ({trackPublicEvent: jest.fn(), track: jest.fn()}))
jest.mock('shared/websockets/server', () => ({broadcast: jest.fn(), broadcastMulti: jest.fn()}))

import {banUser} from 'api/ban-user'
import {deleteMe} from 'api/delete-me'
import {AuthedUser} from 'api/helpers/endpoint'
import {
  BANNED_EMAIL_HOLD_TTL_DAYS,
  findBannedEmail,
  rememberBannedEmail,
} from 'shared/moderation/banned-emails'

import {asAnon, getTestDb, resetDb, seedUser} from './helpers/db'

const MOD = 'mod'
const LEAVING = 'leaving'
const EMAIL = 'Scammer.Sam+1@gmail.com'
const reason = {reasonCategory: 'other', reasonDetails: ''} as any

/** A member with an address, as signup stores it on the private user. */
async function seedWithEmail(id: string, email: string, user: Record<string, unknown> = {}) {
  await seedUser(id, {user})
  await getTestDb().none(
    `update private_users set data = data || jsonb_build_object('email', $2::text) where id = $1`,
    [id, email],
  )
}
const deleteAccount = (id: string) => deleteMe(reason, {uid: id} as AuthedUser, {} as any)
const rows = () => getTestDb().manyOrNone(`select * from banned_emails`)

beforeEach(async () => {
  await resetDb()
  await seedUser(MOD)
})

describe('deleting a banned account', () => {
  it('keeps a fingerprint of its address with the ban, and the address nowhere', async () => {
    await seedWithEmail(LEAVING, EMAIL, {
      is_banned_from_posting: true,
      ban_reason: 'confirmed_abuse',
    })
    await deleteAccount(LEAVING)

    const [row, ...rest] = await rows()
    expect(rest).toEqual([])
    expect(row).toMatchObject({ban_reason: 'confirmed_abuse', expires_at: null})
    expect(row.email_hash).toMatch(/^[0-9a-f]{64}$/)
    // Nothing in the row can be read as the address, or as part of it.
    expect(JSON.stringify(row).toLowerCase()).not.toMatch(/scammer|sam|gmail/)

    // The account itself is gone.
    const {count} = await getTestDb().one(
      `select count(*)::int as count from users where id = $1`,
      [LEAVING],
    )
    expect(count).toBe(0)
  })

  it('is found again by a signup with the same mailbox, however it is spelled', async () => {
    await seedWithEmail(LEAVING, EMAIL, {
      is_banned_from_posting: true,
      ban_reason: 'confirmed_abuse',
    })
    await deleteAccount(LEAVING)

    const pg = getTestDb()
    const lockedOut = {banReason: 'confirmed_abuse', lockedOut: true}
    expect(await findBannedEmail(pg, EMAIL)).toEqual(lockedOut)
    expect(await findBannedEmail(pg, 'scammersam@gmail.com')).toEqual(lockedOut)
    expect(await findBannedEmail(pg, 'SCAMMER.SAM@googlemail.com')).toEqual(lockedOut)
    // Another mailbox is another person.
    expect(await findBannedEmail(pg, 'scammersam2@gmail.com')).toBeNull()
    expect(await findBannedEmail(pg, 'scammersam@proton.me')).toBeNull()
  })

  it('keeps a hold as a hold, for 90 days', async () => {
    await seedWithEmail(LEAVING, 'held@example.com', {
      is_banned_from_posting: true,
      ban_reason: 'auto_rate_limit',
    })
    await deleteAccount(LEAVING)

    const pg = getTestDb()
    expect(await findBannedEmail(pg, 'held@example.com')).toEqual({
      banReason: 'auto_rate_limit',
      lockedOut: false,
    })
    const {days} = await pg.one(
      `select round(extract(epoch from expires_at - now()) / 86400)::int as days from banned_emails`,
    )
    expect(days).toBe(BANNED_EMAIL_HOLD_TTL_DAYS)

    // Past that, nobody having judged the account, the address is clean again.
    await pg.none(`update banned_emails set expires_at = now() - interval '1 minute'`)
    expect(await findBannedEmail(pg, 'held@example.com')).toBeNull()
  })

  it('keeps the latest ban when the same address is deleted twice', async () => {
    const pg = getTestDb()
    await rememberBannedEmail(pg, 'twice@example.com', 'under_review')
    await rememberBannedEmail(pg, 'twice@example.com', 'confirmed_abuse')
    expect(await rows()).toHaveLength(1)
    expect(await findBannedEmail(pg, 'twice@example.com')).toEqual({
      banReason: 'confirmed_abuse',
      lockedOut: true,
    })
  })
})

describe('deleting an account in good standing', () => {
  it('keeps nothing of its address', async () => {
    await seedWithEmail(LEAVING, 'fine@example.com')
    await deleteAccount(LEAVING)
    expect(await rows()).toEqual([])
    expect(await findBannedEmail(getTestDb(), 'fine@example.com')).toBeNull()
  })
})

describe('a moderator lifting the ban of the account that came back', () => {
  it('clears the address, so a later deletion and return starts clean', async () => {
    const pg = getTestDb()
    await rememberBannedEmail(pg, 'back@example.com', 'confirmed_abuse')
    // The account that signed up with it, banned from the start.
    await seedWithEmail('back', 'back@example.com', {
      is_banned_from_posting: true,
      ban_reason: 'confirmed_abuse',
    })

    await banUser({userId: 'back', unban: true}, {uid: MOD} as AuthedUser, {} as any)

    expect(await rows()).toEqual([])
    expect(await findBannedEmail(pg, 'back@example.com')).toBeNull()
  })

  it('keeps it while the account stays banned', async () => {
    const pg = getTestDb()
    await rememberBannedEmail(pg, 'back@example.com', 'under_review')
    await seedWithEmail('back', 'back@example.com', {
      is_banned_from_posting: true,
      ban_reason: 'under_review',
    })
    await banUser(
      {userId: 'back', unban: false, reason: 'confirmed_abuse'},
      {uid: MOD} as AuthedUser,
      {} as any,
    )
    expect(await rows()).toHaveLength(1)
  })
})

describe('the anon key', () => {
  it('can neither read nor write banned_emails', async () => {
    await rememberBannedEmail(getTestDb(), 'a@example.com', 'confirmed_abuse')
    await expect(asAnon((tx) => tx.any('select * from banned_emails'))).rejects.toThrow(
      /permission denied/,
    )
    await expect(
      asAnon((tx) => tx.none(`insert into banned_emails (email_hash) values ('x')`)),
    ).rejects.toThrow(/permission denied/)
  })
})
