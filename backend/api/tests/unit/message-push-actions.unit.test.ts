// The server half of the actions on an Android message notification (docs/push-notifications.md,
// "Replying from the notification"): what the push of a message carries for them, and the seen time
// written with a reply sent from the notification.
jest.mock('shared/supabase/init')
jest.mock('shared/utils')
jest.mock('shared/websockets/server')
jest.mock('shared/encryption', () => ({
  encryptMessage: () => ({ciphertext: 'c', iv: 'i', tag: 't'}),
}))
jest.mock('shared/mobile')
jest.mock('shared/analytics')
jest.mock('email/functions/helpers')

import {
  insertPrivateMessage,
  notifyOtherUserInChannelIfInactive,
} from 'api/helpers/private-messages'
import {User} from 'common/user'
import {sendMobileNotifications, sendWebNotifications} from 'shared/mobile'
import * as sharedUtils from 'shared/utils'

const CHANNEL = 42
const sender = {id: 'alice', name: 'Alice', username: 'alice', avatarUrl: 'https://x/a.jpg'} as User
const doc = (text: string) => ({
  type: 'doc',
  content: [{type: 'paragraph', content: [{type: 'text', text}]}],
})

let mockPg: any

beforeEach(() => {
  jest.resetAllMocks()
  mockPg = {
    manyOrNone: jest.fn().mockResolvedValue([{user_id: 'bob', muted: false}]),
    // More than one message today: no email, which is not what these tests are about.
    one: jest.fn().mockResolvedValue({today_count: '5', receiver_replied: true}),
    none: jest.fn(),
    tx: jest.fn(),
  }
  mockPg.tx.mockImplementation((fn: (tx: any) => unknown) => fn(mockPg))
  ;(sharedUtils.getUser as jest.Mock).mockResolvedValue({id: 'bob', name: 'Bob'})
})

describe('the push of a message', () => {
  it('lets the receiver reply from the notification and, on a first message, see the profile', async () => {
    await notifyOtherUserInChannelIfInactive(CHANNEL, sender, doc('Hi Bob'), mockPg, {opener: true})

    expect(sendMobileNotifications).toBeCalledWith(
      mockPg,
      'bob',
      expect.objectContaining({
        body: 'Hi Bob',
        conversation: true,
        replyChannelId: CHANNEL,
        profilePath: '/alice',
      }),
    )
    // The web push is what it was: neither key.
    const web = JSON.parse((sendWebNotifications as jest.Mock).mock.calls[0][2])
    expect(web).not.toHaveProperty('replyChannelId')
    expect(web).not.toHaveProperty('profilePath')
  })

  it('offers no profile after the first message', async () => {
    await notifyOtherUserInChannelIfInactive(CHANNEL, sender, doc('Still there?'), mockPg)
    const payload = (sendMobileNotifications as jest.Mock).mock.calls[0][2]
    expect(payload.replyChannelId).toBe(CHANNEL)
    expect(payload).not.toHaveProperty('profilePath')
  })

  it('offers no reply to a kind decline, which closes the conversation', async () => {
    await notifyOtherUserInChannelIfInactive(CHANNEL, sender, doc('No thanks'), mockPg, {
      decline: true,
    })
    expect((sendMobileNotifications as jest.Mock).mock.calls[0][2]).not.toHaveProperty(
      'replyChannelId',
    )
  })
})

describe('insertPrivateMessage with markSeen', () => {
  it('writes the author seen time in the same transaction as the message', async () => {
    mockPg.one.mockResolvedValue({created_time: 'now'})
    await insertPrivateMessage(doc('Yes!'), CHANNEL, 'bob', 'private', mockPg, {markSeen: true})

    expect(mockPg.tx).toBeCalledTimes(1)
    expect(mockPg.one.mock.calls[0][0]).toContain('insert into private_user_messages')
    const seen = mockPg.none.mock.calls.find(([sql]: [string]) =>
      sql.includes('private_user_seen_message_channels'),
    )
    expect(seen?.[1]).toEqual(['bob', CHANNEL])
    // After the message, so that both read the same now().
    expect(mockPg.none.mock.calls.at(-1)).toBe(seen)
  })

  it('stays out of a transaction otherwise, as before', async () => {
    mockPg.one.mockResolvedValue({created_time: 'now'})
    await insertPrivateMessage(doc('Yes!'), CHANNEL, 'bob', 'private', mockPg)
    expect(mockPg.tx).not.toBeCalled()
    expect(
      mockPg.none.mock.calls.some(([sql]: [string]) =>
        sql.includes('private_user_seen_message_channels'),
      ),
    ).toBe(false)
  })
})
