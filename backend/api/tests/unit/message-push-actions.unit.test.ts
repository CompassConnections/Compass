// The server half of the actions on an Android message notification (docs/push-notifications.md,
// "Replying from the notification"): what the push of a message carries for them, and the seen time
// written with a reply sent from the notification. Also who a message notifies at all: the other
// member of a 1:1 conversation, and every member of a group ("Group conversations").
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
import {sendNewMessageEmail} from 'email/functions/helpers'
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

// docs/push-notifications.md, "Group conversations".
describe('the push of a group message', () => {
  const member = (user_id: string, name: string, rest: object = {}) => ({
    user_id,
    name,
    has_left: false,
    muted: false,
    ...rest,
  })
  const mobilePushes = () =>
    Object.fromEntries(
      (sendMobileNotifications as jest.Mock).mock.calls.map(([, userId, payload]) => [
        userId,
        payload,
      ]),
    )
  const webPushes = () =>
    Object.fromEntries(
      (sendWebNotifications as jest.Mock).mock.calls.map(([, userId, payload]) => [
        userId,
        JSON.parse(payload),
      ]),
    )

  it('goes to every other member, titled as the group and saying who wrote', async () => {
    mockPg.manyOrNone.mockResolvedValue([
      member('alice', 'Alice Martin'),
      member('bob', 'Bob Stone'),
      member('carol', 'Carol'),
      member('dan', 'Dan'),
    ])
    await notifyOtherUserInChannelIfInactive(CHANNEL, sender, doc('Saturday?'), mockPg)

    const mobile = mobilePushes()
    expect(Object.keys(mobile).sort()).toEqual(['bob', 'carol', 'dan'])
    // The title is what the receiver's app calls the conversation: the others, by first name.
    expect(mobile.bob).toMatchObject({
      title: 'Alice, Carol & 1 more',
      body: 'Alice: Saturday?',
      url: `/messages/${CHANNEL}`,
      collapseKey: `channel-${CHANNEL}`,
      conversation: true,
      replyChannelId: CHANNEL,
    })
    expect(mobile.dan.title).toBe('Alice, Bob & 1 more')
    // One notification holds every sender's messages, so it carries no one's photo or profile.
    expect(mobile.bob).not.toHaveProperty('avatarUrl')
    expect(mobile.bob).not.toHaveProperty('profilePath')

    const web = webPushes()
    expect(Object.keys(web).sort()).toEqual(['bob', 'carol', 'dan'])
    expect(web.carol).toMatchObject({title: 'Alice, Bob & 1 more', body: 'Alice: Saturday?'})
    expect(web.carol).not.toHaveProperty('replyChannelId')
  })

  it('sends no email', async () => {
    mockPg.manyOrNone.mockResolvedValue([
      member('alice', 'Alice'),
      member('bob', 'Bob'),
      member('carol', 'Carol'),
    ])
    // A first message of the day would be emailed in a 1:1 conversation.
    mockPg.one.mockResolvedValue({today_count: '1', receiver_replied: false})
    ;(sharedUtils.getPrivateUser as jest.Mock).mockResolvedValue({id: 'bob'})
    await notifyOtherUserInChannelIfInactive(CHANNEL, sender, doc('Hello all'), mockPg)

    expect(sendMobileNotifications).toBeCalledTimes(2)
    expect(sendNewMessageEmail).not.toBeCalled()
  })

  it('skips the members who muted it or left it', async () => {
    mockPg.manyOrNone.mockResolvedValue([
      member('alice', 'Alice'),
      member('bob', 'Bob', {muted: true}),
      member('carol', 'Carol', {has_left: true}),
      member('eve', 'Eve'),
      member('fay', 'Fay'),
    ])
    await notifyOtherUserInChannelIfInactive(CHANNEL, sender, doc('Hi'), mockPg)

    const mobile = mobilePushes()
    expect(Object.keys(mobile).sort()).toEqual(['eve', 'fay'])
    // Bob muted the group and is still in it; Carol left, so she is not named.
    expect(mobile.eve.title).toBe('Alice, Bob & 1 more')
    expect(Object.keys(webPushes()).sort()).toEqual(['eve', 'fay'])
  })

  it('reads as a message from the sender once everyone else has left, still without an email', async () => {
    mockPg.manyOrNone.mockResolvedValue([
      member('alice', 'Alice Martin'),
      member('bob', 'Bob'),
      member('carol', 'Carol', {has_left: true}),
    ])
    mockPg.one.mockResolvedValue({today_count: '1', receiver_replied: false})
    await notifyOtherUserInChannelIfInactive(CHANNEL, sender, doc('Just us'), mockPg, {
      opener: true,
    })

    expect(sendMobileNotifications).toBeCalledTimes(1)
    const payload = (sendMobileNotifications as jest.Mock).mock.calls[0][2]
    expect(payload).toMatchObject({title: 'Alice', body: 'Just us', avatarUrl: sender.avatarUrl})
    // A group all the same: no first-message profile, no email.
    expect(payload).not.toHaveProperty('profilePath')
    expect(sendNewMessageEmail).not.toBeCalled()
  })

  it('keeps the push of one member when the push of another fails', async () => {
    mockPg.manyOrNone.mockResolvedValue([
      member('alice', 'Alice'),
      member('bob', 'Bob'),
      member('carol', 'Carol'),
    ])
    jest.spyOn(console, 'error').mockImplementation(() => {})
    ;(sendMobileNotifications as jest.Mock).mockImplementation(async (_pg, userId) => {
      if (userId === 'bob') throw new Error('FCM down')
    })
    await notifyOtherUserInChannelIfInactive(CHANNEL, sender, doc('Hi'), mockPg)
    expect(Object.keys(mobilePushes()).sort()).toEqual(['bob', 'carol'])
  })
})

describe('a 1:1 conversation', () => {
  it('sends nothing to a member who closed it', async () => {
    mockPg.manyOrNone.mockResolvedValue([
      {user_id: 'alice', name: 'Alice', has_left: false, muted: false},
      {user_id: 'bob', name: 'Bob', has_left: true, muted: false},
    ])
    await notifyOtherUserInChannelIfInactive(CHANNEL, sender, doc('Hi'), mockPg)
    expect(sendMobileNotifications).not.toBeCalled()
    expect(sendWebNotifications).not.toBeCalled()
    expect(sendNewMessageEmail).not.toBeCalled()
  })

  it('sends nothing to a member who muted it', async () => {
    mockPg.manyOrNone.mockResolvedValue([
      {user_id: 'alice', name: 'Alice', has_left: false, muted: false},
      {user_id: 'bob', name: 'Bob', has_left: false, muted: true},
    ])
    await notifyOtherUserInChannelIfInactive(CHANNEL, sender, doc('Hi'), mockPg)
    expect(sendMobileNotifications).not.toBeCalled()
    expect(sendWebNotifications).not.toBeCalled()
  })

  it('emails the first message of the day', async () => {
    mockPg.manyOrNone.mockResolvedValue([
      {user_id: 'alice', name: 'Alice', has_left: false, muted: false},
      {user_id: 'bob', name: 'Bob', has_left: false, muted: false},
    ])
    mockPg.one.mockResolvedValue({today_count: '1', receiver_replied: false})
    ;(sharedUtils.getPrivateUser as jest.Mock).mockResolvedValue({id: 'bob'})
    await notifyOtherUserInChannelIfInactive(CHANNEL, sender, doc('Hi Bob'), mockPg)
    expect((sendMobileNotifications as jest.Mock).mock.calls[0][2]).toMatchObject({
      title: 'Alice',
      body: 'Hi Bob',
      avatarUrl: sender.avatarUrl,
    })
    expect(sendNewMessageEmail).toBeCalledTimes(1)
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
