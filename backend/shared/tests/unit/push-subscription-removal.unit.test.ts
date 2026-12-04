import * as admin from 'firebase-admin'
import {isTokenGoneError, sendMobileNotifications, sendPushToToken} from 'shared/mobile'

jest.mock('firebase-admin', () => ({messaging: jest.fn()}))

// FCM's answers, as a validate-only send to a real Android token gave them (firebase-admin 13.5).
const fcmError = (code: string, message: string) => Object.assign(new Error(message), {code})
const tooLarge = () =>
  fcmError('messaging/invalid-argument', 'Message is too large. The maximum is 4K (4096 bytes).')
const malformedToken = () =>
  fcmError(
    'messaging/invalid-argument',
    'The registration token is not a valid FCM registration token',
  )
const unregistered = () => fcmError('messaging/registration-token-not-registered', 'NotRegistered')

const send = jest.fn()
const pg = {none: jest.fn(), manyOrNone: jest.fn()}
const payload = {title: 'Alice', body: 'Hello', url: '/messages/123'}

const removedRows = () =>
  pg.none.mock.calls.filter(([sql]) => /delete\s+from\s+push_subscriptions_mobile/i.test(sql))

beforeEach(() => {
  jest.clearAllMocks()
  ;(admin.messaging as jest.Mock).mockReturnValue({send})
  jest.spyOn(console, 'log').mockImplementation(() => {})
  jest.spyOn(console, 'warn').mockImplementation(() => {})
  jest.spyOn(console, 'error').mockImplementation(() => {})
})

describe('sendPushToToken', () => {
  it('removes the subscription of a token FCM no longer knows', async () => {
    send.mockRejectedValue(unregistered())
    await sendPushToToken(pg as any, 'bob', 'token', payload)
    expect(removedRows()).toEqual([[expect.any(String), ['token', 'bob']]])
  })

  it('removes the subscription of a malformed token', async () => {
    send.mockRejectedValue(malformedToken())
    await sendPushToToken(pg as any, 'bob', 'token', payload)
    expect(removedRows()).toHaveLength(1)
  })

  it('keeps the subscription when the message itself is refused', async () => {
    send.mockRejectedValue(tooLarge())
    await sendPushToToken(pg as any, 'bob', 'token', payload)
    expect(removedRows()).toEqual([])
  })

  it('keeps the subscription on any other failure', async () => {
    for (const err of [
      fcmError('messaging/third-party-auth-error', 'APNs key'),
      fcmError('messaging/mismatched-credential', 'SenderId mismatch'),
      fcmError('messaging/server-unavailable', 'Unavailable'),
      fcmError('messaging/invalid-argument', 'Invalid value at message.data'),
      new Error('socket hang up'),
    ]) {
      send.mockRejectedValueOnce(err)
      await sendPushToToken(pg as any, 'bob', 'token', payload)
    }
    expect(removedRows()).toEqual([])
  })
})

describe('isTokenGoneError', () => {
  it('is true only for an unknown or malformed token', () => {
    expect(isTokenGoneError(unregistered())).toBe(true)
    expect(isTokenGoneError(malformedToken())).toBe(true)
    expect(isTokenGoneError({code: 'messaging/invalid-registration-token'})).toBe(true)
    expect(isTokenGoneError(tooLarge())).toBe(false)
    expect(isTokenGoneError({code: 'messaging/invalid-argument'})).toBe(false)
    expect(isTokenGoneError({})).toBe(false)
  })
})

// What happened on a phone on 2026-12-04: a message of some 10 KB to a member whose Android app draws
// its own notifications. The iOS alert went to the Android token with the whole text, FCM refused the
// message as too large, the row was deleted, and the "ok" sent a moment later had no device to go to.
describe('a very long message, then a short one, to an Android phone', () => {
  // A sentence of 107 characters with a typographic apostrophe, 97 times over, no separator.
  let sentence =
    'This is a test sentence that isn’t short, written to see how a long message is shaped by m'
  sentence = sentence.padEnd(107, 'x')
  const long = sentence.repeat(97)

  beforeEach(() => {
    process.env.PUSH_REPLY_TOKEN_SECRET = 'k'.repeat(48)
    pg.manyOrNone.mockResolvedValue([
      {id: 456, token: 't'.repeat(163), platform: 'android', renders_message_notifications: true},
    ])
    // FCM refuses a message over 4 KB. Its own measure is looser than the JSON (see
    // push-message.unit.test.ts), so this stand-in is stricter than FCM.
    send.mockImplementation(async (message) => {
      if (Buffer.byteLength(JSON.stringify(message), 'utf8') > 4096) throw tooLarge()
      return 'projects/compass-130ba/messages/1'
    })
  })
  afterEach(() => {
    delete process.env.PUSH_REPLY_TOKEN_SECRET
  })

  it('delivers both and keeps the subscription', async () => {
    const message = {
      title: 'Alice',
      url: '/messages/123',
      collapseKey: 'channel-123',
      conversation: true,
      avatarUrl:
        'https://firebasestorage.googleapis.com/v0/b/compass-130ba-public/o/user-images%2Fabc%2Fphoto.jpg?alt=media&token=01234567-89ab-cdef-0123-456789abcdef',
      replyChannelId: 123,
    }
    expect(Buffer.byteLength(long, 'utf8')).toBeGreaterThan(10_000)

    await sendMobileNotifications(pg as any, 'bob', {...message, body: long})
    await sendMobileNotifications(pg as any, 'bob', {...message, body: 'ok'})

    expect(send).toHaveBeenCalledTimes(2)
    const results = await Promise.allSettled(send.mock.results.map((r) => r.value))
    expect(results.map((r) => r.status)).toEqual(['fulfilled', 'fulfilled'])
    expect(send.mock.calls[0][0]).not.toHaveProperty('apns')
    expect(send.mock.calls[1][0].data.body).toBe('ok')
    expect(removedRows()).toEqual([])
  })
})
