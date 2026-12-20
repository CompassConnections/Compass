// Photo verification (docs/photo-verification.md), against real Postgres. The provider is the one
// part that is faked: what a session came to and what two photos answered are set by each test.
// The rest is the real handlers and the real trigger, since the rules live in both: which photos
// carry the mark, what a reorder keeps, whose hold a passed check lifts, and who may write first.
jest.mock('common/envs/constants', () => {
  const actual = jest.requireActual('common/envs/constants')
  return {
    ...actual,
    isAdminId: (id: string) => id === 'admin',
    isModId: (id: string) => id === 'admin',
  }
})
jest.mock('shared/helpers/auth', () => ({
  throwErrorIfNotAdmin: jest.fn(async (id: string) => {
    if (id !== 'admin') throw Object.assign(new Error('forbidden'), {code: 403})
  }),
  throwErrorIfNotMod: jest.fn(async (id: string) => {
    if (id !== 'admin') throw Object.assign(new Error('forbidden'), {code: 403})
  }),
}))
jest.mock('shared/websockets/server', () => ({broadcast: jest.fn(), broadcastMulti: jest.fn()}))
jest.mock('common/discord/core', () => ({sendDiscordMessage: jest.fn()}))
jest.mock('shared/analytics', () => ({trackPublicEvent: jest.fn(), track: jest.fn()}))
jest.mock('email/functions/helpers', () => ({sendPhotoVerificationRequiredEmail: jest.fn()}))
jest.mock('shared/compatibility/compute-scores', () => ({
  recomputeCompatibilityScoresForUser: jest.fn(),
}))

jest.mock('shared/mobile', () => ({
  sendWebNotifications: jest.fn(),
  sendMobileNotifications: jest.fn(),
}))
// Starting a conversation asks Firebase whether the address is verified.
jest.mock('firebase-admin', () => ({
  auth: jest.fn(() => ({getUser: jest.fn(async () => ({emailVerified: true, email: 'a@b.c'}))})),
}))

const mockProvider = {
  name: 'didit',
  createSession: jest.fn(),
  getDecision: jest.fn(),
  compareFaces: jest.fn(),
  deleteSession: jest.fn(),
}
jest.mock('shared/photo-verification/provider', () => ({
  photoVerificationConfigured: () => true,
  getPhotoVerificationProvider: () => mockProvider,
}))
// Every photo can be read. The bytes are the address, so a test can tell which photo was compared.
jest.mock('shared/photo-verification/photos', () => ({
  fetchProfilePhoto: jest.fn(async (url: string) => ({
    bytes: Buffer.from(url),
    contentType: 'image/jpeg',
  })),
}))

import {banUser} from 'api/ban-user'
import {createPrivateUserMessageChannel} from 'api/create-private-user-message-channel'
import {getPhotoVerification} from 'api/get-photo-verification'
import {loadProfiles} from 'api/get-profiles'
import {getUserAndProfile} from 'api/get-user-and-profile'
import {AuthedUser} from 'api/helpers/endpoint'
import {photoVerificationWebhook} from 'api/photo-verification-webhook'
import {requirePhotoVerification} from 'api/require-photo-verification'
import {startPhotoVerification} from 'api/start-photo-verification'
import {updateProfileEndpoint} from 'api/update-profile'
import {sendDiscordMessage} from 'common/discord/core'
import {
  MAX_PHOTO_VERIFICATION_ATTEMPTS_PER_DAY,
  VERIFIED_PHOTO_SENDERS_ONLY_CODE,
} from 'common/photo-verification'
import {sendPhotoVerificationRequiredEmail} from 'email/functions/helpers'
import {verifiedPhotoSendersOnlyAmong} from 'shared/photo-verification/senders'

import {getTestDb, resetDb, seedUser} from './helpers/db'

const ADMIN = 'admin'
const MEMBER = 'member'
const OTHER = 'other'

const photo = (name: string) =>
  `https://firebasestorage.googleapis.com/v0/b/compass-130ba.firebasestorage.app/o/${name}.jpg`
const MAIN = photo('main')
const SECOND = photo('second')
const THIRD = photo('third')
const LANDSCAPE = photo('landscape')

const as = (uid: string) => ({uid}) as AuthedUser
const call = (handler: any, props: unknown, uid?: string) =>
  handler(props, uid ? as(uid) : undefined, {} as any)

const profileOf = (userId: string) =>
  getTestDb().one(
    `select pinned_url, photo_urls, verified_photo_urls, main_photo_verified_at,
            verified_photo_senders_only
     from profiles where user_id = $1`,
    [userId],
  )
const attemptsOf = (userId: string) =>
  getTestDb().manyOrNone(`select * from photo_verifications where user_id = $1 order by id`, [
    userId,
  ])
const userOf = (userId: string) =>
  getTestDb().one(
    `select u.is_banned_from_posting, u.data->>'banReason' as ban_reason_data, u.ban_reason,
            pu.data->>'holdCause' as hold_cause
     from users u join private_users pu on pu.id = u.id where u.id = $1`,
    [userId],
  )

/** What each photo answers when compared; anything not named is the same person. */
const answers = (byUrl: Record<string, string>) =>
  mockProvider.compareFaces.mockImplementation(async (p: {bytes: Buffer}) => {
    return byUrl[p.bytes.toString()] ?? 'match'
  })

let sessionCount = 0
const start = async (uid: string) => {
  await call(startPhotoVerification, {consent: true}, uid)
  return `session-${sessionCount}`
}
/** A selfie check from start to result, as the member's page runs it. */
const verify = async (uid: string, decision: unknown = {status: 'passed'}) => {
  await start(uid)
  mockProvider.getDecision.mockResolvedValueOnce(decision)
  return call(getPhotoVerification, {}, uid)
}

beforeEach(async () => {
  await resetDb()
  jest.clearAllMocks()
  sessionCount = 0
  mockProvider.createSession.mockImplementation(async () => {
    sessionCount++
    return {sessionId: `session-${sessionCount}`, url: `https://provider.example/${sessionCount}`}
  })
  mockProvider.getDecision.mockResolvedValue({status: 'pending'})
  mockProvider.deleteSession.mockResolvedValue(undefined)
  answers({})
  await seedUser(ADMIN)
  await seedUser(MEMBER, {profile: {pinned_url: MAIN, photo_urls: [SECOND, THIRD]}})
  await seedUser(OTHER, {profile: {pinned_url: photo('other')}})
})

describe('the trigger on profiles', () => {
  const set = (sql: string, values: unknown[]) =>
    getTestDb().none(`update profiles set ${sql} where user_id = '${MEMBER}'`, values)

  it('derives the mark of the main photo from the verified photos', async () => {
    await set('verified_photo_urls = $1', [[SECOND]])
    expect((await profileOf(MEMBER)).main_photo_verified_at).toBeNull()

    await set('verified_photo_urls = $1', [[SECOND, MAIN]])
    expect((await profileOf(MEMBER)).main_photo_verified_at).not.toBeNull()
  })

  it('does not let the mark be written directly', async () => {
    await set('main_photo_verified_at = now()', [])
    expect((await profileOf(MEMBER)).main_photo_verified_at).toBeNull()
  })

  it('keeps the mark, and its date, when another verified photo becomes the main one', async () => {
    await set('verified_photo_urls = $1', [[MAIN, SECOND]])
    const before = (await profileOf(MEMBER)).main_photo_verified_at

    await set('pinned_url = $1, photo_urls = $2', [SECOND, [MAIN, THIRD]])
    const after = await profileOf(MEMBER)
    expect(after.main_photo_verified_at).toEqual(before)
    expect(after.verified_photo_urls.sort()).toEqual([MAIN, SECOND].sort())
  })

  it('takes the mark away when the main photo becomes one that is not verified', async () => {
    await set('verified_photo_urls = $1', [[MAIN]])
    await set('pinned_url = $1, photo_urls = $2', [THIRD, [MAIN, SECOND]])
    const after = await profileOf(MEMBER)
    expect(after.main_photo_verified_at).toBeNull()
    // The old main photo is still on the profile, and still verified.
    expect(after.verified_photo_urls).toEqual([MAIN])
  })

  it('forgets a verified photo that leaves the profile, and one that was never on it', async () => {
    await set('verified_photo_urls = $1', [[MAIN, SECOND, photo('elsewhere')]])
    expect((await profileOf(MEMBER)).verified_photo_urls.sort()).toEqual([MAIN, SECOND].sort())

    await set('photo_urls = $1', [[THIRD]])
    expect((await profileOf(MEMBER)).verified_photo_urls).toEqual([MAIN])

    await set('pinned_url = null', [])
    const after = await profileOf(MEMBER)
    expect(after.verified_photo_urls).toEqual([])
    expect(after.main_photo_verified_at).toBeNull()
  })
})

describe('starting a selfie check', () => {
  it('opens a session with the main photo and records a pending check', async () => {
    const {url} = await call(startPhotoVerification, {consent: true}, MEMBER)
    expect(url).toBe('https://provider.example/1')

    const [opts] = mockProvider.createSession.mock.calls[0]
    expect(opts.reference.bytes.toString()).toBe(MAIN)
    // Nothing that names the member goes to the provider.
    expect(opts.vendorData).not.toContain(MEMBER)
    expect(JSON.stringify({...opts, reference: undefined})).not.toContain(MEMBER)

    const [attempt] = await attemptsOf(MEMBER)
    expect(attempt).toMatchObject({
      status: 'pending',
      provider: 'didit',
      provider_session_id: 'session-1',
      photo_url: MAIN,
    })
  })

  it('needs a main photo', async () => {
    await getTestDb().none(`update profiles set pinned_url = null where user_id = $1`, [MEMBER])
    await expect(call(startPhotoVerification, {consent: true}, MEMBER)).rejects.toMatchObject({
      code: 400,
    })
    expect(mockProvider.createSession).not.toHaveBeenCalled()
  })

  it('stops after the attempts of the day', async () => {
    for (let i = 0; i < MAX_PHOTO_VERIFICATION_ATTEMPTS_PER_DAY; i++) {
      await call(startPhotoVerification, {consent: true}, MEMBER)
    }
    await expect(call(startPhotoVerification, {consent: true}, MEMBER)).rejects.toMatchObject({
      code: 429,
    })
    expect(mockProvider.createSession).toHaveBeenCalledTimes(
      MAX_PHOTO_VERIFICATION_ATTEMPTS_PER_DAY,
    )
  })

  it('is closed to a banned account', async () => {
    await call(banUser, {userId: MEMBER, reason: 'confirmed_abuse'}, ADMIN)
    await expect(call(startPhotoVerification, {consent: true}, MEMBER)).rejects.toMatchObject({
      code: 403,
    })
  })
})

describe('the result of a selfie check', () => {
  it('leaves a check alone while the member has not finished', async () => {
    await start(MEMBER)
    const state = await call(getPhotoVerification, {}, MEMBER)
    expect(state).toMatchObject({verifiedAt: null, latest: {status: 'pending'}})
    expect(mockProvider.deleteSession).not.toHaveBeenCalled()
  })

  it('marks the main photo, and asks nothing about the photos behind it', async () => {
    const state = await verify(MEMBER)

    expect(state).toMatchObject({
      configured: true,
      hasMainPhoto: true,
      photoCount: 3,
      verifiedPhotoCount: 1,
      latest: {status: 'passed', failure: null},
    })
    expect(state.verifiedAt).not.toBeNull()

    const profile = await profileOf(MEMBER)
    expect(profile.verified_photo_urls).toEqual([MAIN])
    expect(profile.main_photo_verified_at).not.toBeNull()

    // Each comparison is billed: a photo behind the main one waits until it is put first.
    expect(mockProvider.compareFaces).not.toHaveBeenCalled()
    const [attempt] = await attemptsOf(MEMBER)
    expect(attempt.photo_results).toEqual({})
    expect(attempt.decided_time).not.toBeNull()
    // The selfie does not stay at the provider.
    expect(mockProvider.deleteSession).toHaveBeenCalledWith('session-1')
  })

  it('marks nothing when the selfie does not match, and says why', async () => {
    const state = await verify(MEMBER, {status: 'failed', failure: 'no_match'})
    expect(state).toMatchObject({verifiedAt: null, latest: {status: 'failed', failure: 'no_match'}})
    expect((await profileOf(MEMBER)).verified_photo_urls).toEqual([])
    expect(mockProvider.compareFaces).not.toHaveBeenCalled()
    expect(mockProvider.deleteSession).toHaveBeenCalledWith('session-1')
  })

  it('settles once, whoever asks twice', async () => {
    await start(MEMBER)
    mockProvider.getDecision.mockResolvedValue({status: 'passed'})
    await Promise.all([
      call(getPhotoVerification, {}, MEMBER),
      call(photoVerificationWebhook, {session_id: 'session-1'}),
    ])
    expect(mockProvider.deleteSession).toHaveBeenCalledTimes(1)
    expect((await profileOf(MEMBER)).verified_photo_urls).toEqual([MAIN])
  })

  it('is settled by the webhook, which believes only the session id', async () => {
    await start(MEMBER)
    mockProvider.getDecision.mockResolvedValue({status: 'failed', failure: 'not_live'})
    // The body claims a pass; the provider, asked with our key, says otherwise.
    const res = await call(photoVerificationWebhook, {session_id: 'session-1', status: 'Approved'})
    expect(res).toEqual({received: true})
    expect((await attemptsOf(MEMBER))[0]).toMatchObject({
      status: 'failed',
      failure_reason: 'not_live',
    })
    expect((await profileOf(MEMBER)).main_photo_verified_at).toBeNull()
  })

  it('answers a session it does not know like one it does', async () => {
    expect(await call(photoVerificationWebhook, {session_id: 'nobody'})).toEqual({received: true})
    expect(mockProvider.getDecision).not.toHaveBeenCalled()
  })

  it('does not mark a main photo that replaced the one the selfie matched', async () => {
    await start(MEMBER)
    await getTestDb().none(
      `update profiles set pinned_url = $2, photo_urls = $3 where user_id = $1`,
      [MEMBER, THIRD, [MAIN, SECOND]],
    )
    mockProvider.getDecision.mockResolvedValueOnce({status: 'passed'})
    const state = await call(getPhotoVerification, {}, MEMBER)

    expect(state).toMatchObject({verifiedAt: null, latest: {status: 'passed'}})
    // The photo that was checked is still theirs, and still verified, behind the new main one.
    expect((await profileOf(MEMBER)).verified_photo_urls).toEqual([MAIN])
  })
})

describe('photos changed after the check', () => {
  const save = (props: unknown) => call(updateProfileEndpoint, props, MEMBER)

  beforeEach(async () => {
    answers({[THIRD]: 'no_match'})
    await verify(MEMBER)
    mockProvider.compareFaces.mockClear()
  })

  it('compares a new main photo with a verified one when the profile is saved', async () => {
    const {result} = await save({pinned_url: SECOND, photo_urls: [MAIN, THIRD]})
    // The new main photo alone: the third photo, behind it, is not asked about.
    expect(mockProvider.compareFaces).toHaveBeenCalledTimes(1)
    const [compared, reference] = mockProvider.compareFaces.mock.calls[0]
    expect(compared.bytes.toString()).toBe(SECOND)
    expect(reference.bytes.toString()).toBe(MAIN)
    // The row the save returns already carries the new mark.
    expect(result.verified_photo_urls.sort()).toEqual([MAIN, SECOND].sort())
    expect(result.main_photo_verified_at).not.toBeNull()
  })

  it('does not compare a photo added behind the main one', async () => {
    const added = photo('added')
    const {result} = await save({photo_urls: [SECOND, THIRD, added]})
    expect(mockProvider.compareFaces).not.toHaveBeenCalled()
    expect(result.verified_photo_urls).toEqual([MAIN])
    expect(result.main_photo_verified_at).not.toBeNull()
  })

  it('keeps the mark of the profile when a verified photo is made the main one', async () => {
    await save({pinned_url: SECOND, photo_urls: [MAIN, THIRD]})
    mockProvider.compareFaces.mockClear()
    const {result} = await save({pinned_url: MAIN, photo_urls: [SECOND, THIRD]})
    expect(result.main_photo_verified_at).not.toBeNull()
    // Nothing to ask: the main photo is already verified.
    expect(mockProvider.compareFaces).not.toHaveBeenCalled()
  })

  it('asks about a photo once: one that did not match is not sent again', async () => {
    await save({pinned_url: THIRD, photo_urls: [MAIN, SECOND]})
    await save({pinned_url: MAIN, photo_urls: [SECOND, THIRD]})
    await save({pinned_url: THIRD, photo_urls: [MAIN, SECOND]})
    expect(mockProvider.compareFaces).toHaveBeenCalledTimes(1)
  })

  it('leaves a new main photo that does not match without the mark', async () => {
    answers({[LANDSCAPE]: 'no_face'})
    const {result} = await save({pinned_url: LANDSCAPE, photo_urls: [MAIN, SECOND, THIRD]})
    expect(result.main_photo_verified_at).toBeNull()
    expect(result.verified_photo_urls).toEqual([MAIN])
  })

  it('asks the provider nothing for a member who never verified', async () => {
    await call(updateProfileEndpoint, {photo_urls: [photo('new')]}, OTHER)
    expect(mockProvider.compareFaces).not.toHaveBeenCalled()
  })

  it('does not take the verified photos from the client', async () => {
    await save({verified_photo_urls: [THIRD], main_photo_verified_at: null} as any).catch(() => {})
    const profile = await profileOf(MEMBER)
    expect(profile.verified_photo_urls).toEqual([MAIN])
    expect(profile.main_photo_verified_at).not.toBeNull()
  })
})

describe('a verification a moderator asked for', () => {
  const require = (userId: string, on = true, by = ADMIN) =>
    call(requirePhotoVerification, {userId, require: on}, by)

  it('is for moderators', async () => {
    await expect(require(MEMBER, true, OTHER)).rejects.toBeTruthy()
    expect((await userOf(MEMBER)).is_banned_from_posting).toBe(false)
  })

  it('holds the account, tells the member, and says so on their page', async () => {
    await require(MEMBER)
    expect(await userOf(MEMBER)).toMatchObject({
      is_banned_from_posting: true,
      hold_cause: 'photo_verification',
    })
    expect(sendPhotoVerificationRequiredEmail).toHaveBeenCalledTimes(1)
    expect(sendDiscordMessage).toHaveBeenCalledWith(
      expect.stringContaining('Photo verification required'),
      'reports',
    )
    expect(await call(getPhotoVerification, {}, MEMBER)).toMatchObject({required: true})
  })

  it('is lifted by the member passing the check, with no moderator', async () => {
    await require(MEMBER)
    const state = await verify(MEMBER)
    expect(state.required).toBe(false)
    expect(await userOf(MEMBER)).toMatchObject({is_banned_from_posting: false, hold_cause: null})
    expect(sendDiscordMessage).toHaveBeenCalledWith(
      expect.stringContaining('passed: hold lifted'),
      'reports',
    )
    // The check was made under a requirement, and by whom is kept with it.
    expect((await attemptsOf(MEMBER))[0].required_by).toBe(ADMIN)
  })

  it('stays when the check fails, and the moderators are told', async () => {
    await require(MEMBER)
    await verify(MEMBER, {status: 'failed', failure: 'no_match'})
    expect(await userOf(MEMBER)).toMatchObject({
      is_banned_from_posting: true,
      hold_cause: 'photo_verification',
    })
    expect(sendDiscordMessage).toHaveBeenCalledWith(
      expect.stringContaining('failed: still on hold'),
      'reports',
    )
  })

  it('is not escaped by removing the photos: with no main photo there is no check to pass', async () => {
    await require(MEMBER)
    await call(updateProfileEndpoint, {pinned_url: null, photo_urls: []}, MEMBER)
    expect(await userOf(MEMBER)).toMatchObject({
      is_banned_from_posting: true,
      hold_cause: 'photo_verification',
    })
    await expect(call(startPhotoVerification, {consent: true}, MEMBER)).rejects.toMatchObject({
      code: 400,
    })
    expect(await call(getPhotoVerification, {}, MEMBER)).toMatchObject({
      required: true,
      hasMainPhoto: false,
    })
  })

  describe('once passed, when a save leaves the main photo unverified', () => {
    const save = (props: unknown) => call(updateProfileEndpoint, props, MEMBER)
    const held = {is_banned_from_posting: true, hold_cause: 'photo_verification'}
    const free = {is_banned_from_posting: false, hold_cause: null}

    beforeEach(async () => {
      answers({[THIRD]: 'no_match'})
      await require(MEMBER)
      await verify(MEMBER)
      expect(await userOf(MEMBER)).toMatchObject(free)
      jest.mocked(sendDiscordMessage).mockClear()
    })

    it('holds the account again and tells the moderators', async () => {
      await save({pinned_url: THIRD, photo_urls: [MAIN, SECOND]})
      expect(await userOf(MEMBER)).toMatchObject(held)
      expect(sendDiscordMessage).toHaveBeenCalledWith(
        expect.stringMatching(/on hold again[\s\S]*does not match their verified photos/),
        'reports',
      )
      expect(await call(getPhotoVerification, {}, MEMBER)).toMatchObject({
        required: true,
        verifiedAt: null,
      })
    })

    it('holds for a new photo that cannot be compared, too', async () => {
      const unread = photo('unread')
      answers({[unread]: 'error'})
      await save({pinned_url: unread})
      expect(await userOf(MEMBER)).toMatchObject(held)
    })

    it('leaves alone a new main photo that matches a verified one', async () => {
      await save({pinned_url: photo('new-main'), photo_urls: [MAIN, SECOND, THIRD]})
      expect((await profileOf(MEMBER)).main_photo_verified_at).not.toBeNull()
      expect(await userOf(MEMBER)).toMatchObject(free)
      expect(sendDiscordMessage).not.toHaveBeenCalled()
    })

    it('leaves alone a verified photo made the main one, and a save that sends no photo', async () => {
      await save({pinned_url: SECOND, photo_urls: [MAIN, THIRD]})
      await save({pinned_url: MAIN, photo_urls: [SECOND, THIRD]})
      await save({bio_text: 'Another line about me.'})
      expect(await userOf(MEMBER)).toMatchObject(free)
    })

    it('leaves alone a profile with no photo left', async () => {
      await save({pinned_url: null, photo_urls: []})
      expect(await userOf(MEMBER)).toMatchObject(free)
    })

    it('holds a profile with no main photo whose other photos are not verified', async () => {
      await save({pinned_url: null, photo_urls: [THIRD]})
      expect(await userOf(MEMBER)).toMatchObject(held)
    })

    it('is lifted by a new selfie, which records the moderator who asked', async () => {
      await save({pinned_url: THIRD, photo_urls: [MAIN, SECOND]})
      await verify(MEMBER)
      expect(await userOf(MEMBER)).toMatchObject(free)
      expect((await attemptsOf(MEMBER)).at(-1).required_by).toBe(ADMIN)
    })

    it('is lifted by putting a verified photo back as the main one', async () => {
      await save({pinned_url: THIRD, photo_urls: [MAIN, SECOND]})
      await save({pinned_url: MAIN, photo_urls: [SECOND, THIRD]})
      expect(await userOf(MEMBER)).toMatchObject(free)
    })

    it('ends when a moderator takes the request back or lifts the hold by hand', async () => {
      await save({pinned_url: THIRD, photo_urls: [MAIN, SECOND]})
      await require(MEMBER, false)
      await save({pinned_url: THIRD, photo_urls: [SECOND]})
      expect(await userOf(MEMBER)).toMatchObject(free)

      await require(MEMBER)
      await call(banUser, {userId: MEMBER, unban: true}, ADMIN)
      await save({pinned_url: THIRD, photo_urls: [MAIN]})
      expect(await userOf(MEMBER)).toMatchObject(free)
    })
  })

  it('never holds a member who verified by choice, whatever they do with their photos', async () => {
    answers({[THIRD]: 'no_match'})
    await verify(MEMBER)
    await call(updateProfileEndpoint, {pinned_url: THIRD, photo_urls: [MAIN, SECOND]}, MEMBER)
    expect((await profileOf(MEMBER)).main_photo_verified_at).toBeNull()
    expect(await userOf(MEMBER)).toMatchObject({is_banned_from_posting: false, hold_cause: null})
  })

  it('does not lift a hold placed for another cause', async () => {
    await call(banUser, {userId: MEMBER, reason: 'under_review'}, ADMIN)
    await verify(MEMBER)
    expect((await profileOf(MEMBER)).main_photo_verified_at).not.toBeNull()
    expect((await userOf(MEMBER)).is_banned_from_posting).toBe(true)
  })

  it('can be taken back', async () => {
    await require(MEMBER)
    await require(MEMBER, false)
    expect(await userOf(MEMBER)).toMatchObject({is_banned_from_posting: false, hold_cause: null})
    await expect(require(MEMBER, false)).rejects.toMatchObject({code: 400})
  })

  it('is not asked of a member whose main photo is verified, nor of a banned one', async () => {
    await verify(MEMBER)
    await expect(require(MEMBER)).rejects.toMatchObject({code: 400})
    expect((await userOf(MEMBER)).is_banned_from_posting).toBe(false)

    await call(banUser, {userId: OTHER, reason: 'confirmed_abuse'}, ADMIN)
    await expect(require(OTHER)).rejects.toMatchObject({code: 400})
  })
})

describe('first messages from verified photos only', () => {
  const turnOn = (uid: string) =>
    call(updateProfileEndpoint, {verified_photo_senders_only: true}, uid)
  const stopped = (sender: string, recipient: string) =>
    verifiedPhotoSendersOnlyAmong(getTestDb(), sender, [recipient])

  it('can be asked only by a member whose own main photo is verified', async () => {
    await expect(turnOn(MEMBER)).rejects.toMatchObject({code: 400})
    expect((await profileOf(MEMBER)).verified_photo_senders_only).toBe(false)

    await verify(MEMBER)
    await turnOn(MEMBER)
    expect((await profileOf(MEMBER)).verified_photo_senders_only).toBe(true)
  })

  it('stops a sender whose main photo is not verified, and lets a verified one through', async () => {
    await verify(MEMBER)
    await turnOn(MEMBER)
    expect(await stopped(OTHER, MEMBER)).toEqual([MEMBER])

    await verify(OTHER)
    expect(await stopped(OTHER, MEMBER)).toEqual([])
    // One way: the member who asks for it writes to whom they want.
    expect(await stopped(MEMBER, OTHER)).toEqual([])
  })

  it('refuses the new conversation, and says so on the profile before a word is written', async () => {
    const open = (from: string, to: string) =>
      call(createPrivateUserMessageChannel, {userIds: [to]}, from)
    const flag = async (viewer: string) =>
      ((await getUserAndProfile(`username_${MEMBER}`, viewer))!.profile as any)
        .needs_verified_photo_to_write
    await verify(MEMBER)
    await turnOn(MEMBER)

    await expect(open(OTHER, MEMBER)).rejects.toMatchObject({
      code: 403,
      details: {context: VERIFIED_PHOTO_SENDERS_ONLY_CODE},
    })
    expect(await flag(OTHER)).toBe(true)
    // The setting itself is the member's own business: other readers get its effect only.
    const seen = (await getUserAndProfile(`username_${MEMBER}`, OTHER))!.profile as any
    expect(seen.verified_photo_senders_only).toBeUndefined()

    // An administrator is exempt, as from every limit on who may write.
    expect(await flag(ADMIN)).toBeUndefined()

    // A conversation that already exists is left alone.
    const pg = getTestDb()
    const channel = await pg.one(
      `insert into private_user_message_channels default values returning id`,
    )
    for (const userId of [MEMBER, OTHER]) {
      await pg.none(
        `insert into private_user_message_channel_members (channel_id, user_id) values ($1, $2)`,
        [channel.id, userId],
      )
    }
    expect(await open(OTHER, MEMBER)).toMatchObject({channelId: Number(channel.id)})
    expect(await flag(OTHER)).toBeUndefined()
  })

  it('stops applying while the member who asked is no longer verified', async () => {
    await verify(MEMBER)
    await turnOn(MEMBER)
    await getTestDb().none(`update profiles set pinned_url = $2 where user_id = $1`, [
      MEMBER,
      LANDSCAPE,
    ])
    expect(await stopped(OTHER, MEMBER)).toEqual([])
  })
})

describe('the search filter', () => {
  const search = async (props: Record<string, unknown> = {}) =>
    (
      await loadProfiles({limit: 20, shortBio: true, userId: ADMIN, skipId: ADMIN, ...props} as any)
    ).profiles.map((p: any) => p.user_id)

  it('keeps the profiles whose main photo is verified', async () => {
    await verify(MEMBER)
    expect((await search()).sort()).toEqual([MEMBER, OTHER].sort())
    expect(await search({hasVerifiedPhoto: true})).toEqual([MEMBER])
  })
})
