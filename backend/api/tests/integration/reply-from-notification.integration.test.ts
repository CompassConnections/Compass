// A reply sent from an Android message notification, against real Postgres
// (docs/push-notifications.md, "Replying from the notification"): the token's device row, the message
// and the replier's seen time written together, and the closed-conversation lock. The refusals'
// branching is covered by the unit tests.
jest.mock('shared/encryption', () => ({
  encryptMessage: (plaintext: string) => ({
    ciphertext: Buffer.from(plaintext).toString('base64'),
    iv: 'iv',
    tag: 'tag',
  }),
  decryptMessage: ({ciphertext}: {ciphertext: string}) =>
    Buffer.from(ciphertext, 'base64').toString(),
}))
jest.mock('shared/websockets/server', () => ({broadcast: jest.fn(), broadcastMulti: jest.fn()}))
jest.mock('shared/mobile', () => ({
  sendMobileNotifications: jest.fn(),
  sendWebNotifications: jest.fn(),
}))
jest.mock('email/functions/helpers', () => ({sendNewMessageEmail: jest.fn()}))
jest.mock('shared/analytics', () => ({track: jest.fn()}))

import {AuthedUser} from 'api/helpers/endpoint'
import {insertPrivateMessage} from 'api/helpers/private-messages'
import {leavePrivateUserMessageChannel} from 'api/leave-private-user-message-channel'
import {replyFromNotification} from 'api/reply-from-notification'
import {signReplyToken} from 'shared/push-reply-token'

import {getTestDb, resetDb, seedUser} from './helpers/db'

const A = 'anna'
const B = 'ben'
const SECRET = 'i'.repeat(48)

const doc = (text: string) => ({
  type: 'doc',
  content: [{type: 'paragraph', content: [{type: 'text', text}]}],
})

const reply = (token: string, text: string) =>
  replyFromNotification({token, text}, undefined as any, {} as any)

async function conversation() {
  const pg = getTestDb()
  const {id} = await pg.one<{id: number}>(
    `insert into private_user_message_channels default values returning id`,
  )
  await pg.none(
    `insert into private_user_message_channel_members (channel_id, user_id, role, status)
     values ($1, $2, 'creator', 'joined'), ($1, $3, 'member', 'proposed')`,
    [id, A, B],
  )
  await insertPrivateMessage(doc('Hello Ben, I liked your bio.'), id, A, 'private', pg)
  return id
}

async function device(userId: string) {
  const {id} = await getTestDb().one<{id: number}>(
    `insert into push_subscriptions_mobile (token, platform, user_id, renders_message_notifications)
     values ($1, 'android', $2, true) returning id`,
    [`fcm-${userId}`, userId],
  )
  return id
}

describe('reply-from-notification', () => {
  const saved = process.env.PUSH_REPLY_TOKEN_SECRET
  beforeAll(() => {
    process.env.PUSH_REPLY_TOKEN_SECRET = SECRET
  })
  afterAll(() => {
    if (saved === undefined) delete process.env.PUSH_REPLY_TOKEN_SECRET
    else process.env.PUSH_REPLY_TOKEN_SECRET = saved
  })
  beforeEach(async () => {
    await resetDb()
    for (const id of [A, B]) await seedUser(id)
  })

  it('stores the reply and leaves the conversation read for the replier', async () => {
    const channelId = await conversation()
    const subscriptionId = await device(B)
    const token = signReplyToken({userId: B, channelId, subscriptionId})!

    await expect(reply(token, 'Thanks Anna!\nCoffee on Sunday?')).resolves.toEqual({success: true})

    const pg = getTestDb()
    const messages = await pg.manyOrNone<{user_id: string; ciphertext: string}>(
      `select user_id, ciphertext from private_user_messages where channel_id = $1 order by id`,
      [channelId],
    )
    expect(messages.map((m) => m.user_id)).toEqual([A, B])
    expect(JSON.parse(Buffer.from(messages[1].ciphertext, 'base64').toString())).toEqual({
      type: 'doc',
      content: [
        {type: 'paragraph', content: [{type: 'text', text: 'Thanks Anna!'}]},
        {type: 'paragraph', content: [{type: 'text', text: 'Coffee on Sunday?'}]},
      ],
    })

    // Read up to the reply: the app counts a conversation unread while its last update is later
    // than the member's latest seen time, and both are the same transaction's now().
    const {last_updated_time, seen} = await pg.one(
      `select c.last_updated_time,
              (select max(created_time) from private_user_seen_message_channels s
               where s.channel_id = c.id and s.user_id = $2) as seen
       from private_user_message_channels c where c.id = $1`,
      [channelId, B],
    )
    expect(seen).not.toBeNull()
    expect(new Date(last_updated_time) > new Date(seen)).toBe(false)
  })

  it('is refused once the device signed out', async () => {
    const channelId = await conversation()
    const subscriptionId = await device(B)
    const token = signReplyToken({userId: B, channelId, subscriptionId})!
    await getTestDb().none(`delete from push_subscriptions_mobile where id = $1`, [subscriptionId])

    await expect(reply(token, 'Hi')).rejects.toMatchObject({code: 401})
  })

  it('is refused for a device that belongs to someone else', async () => {
    const channelId = await conversation()
    const annasDevice = await device(A)
    const token = signReplyToken({userId: B, channelId, subscriptionId: annasDevice})!

    await expect(reply(token, 'Hi')).rejects.toMatchObject({code: 401})
  })

  it('holds to the closed-conversation lock and writes nothing', async () => {
    const channelId = await conversation()
    const subscriptionId = await device(B)
    await leavePrivateUserMessageChannel({channelId}, {uid: A} as AuthedUser, {} as any)
    const token = signReplyToken({userId: B, channelId, subscriptionId})!

    await expect(reply(token, 'Hi')).rejects.toMatchObject({code: 403})
    const {count} = await getTestDb().one(
      `select count(*) from private_user_seen_message_channels where user_id = $1`,
      [B],
    )
    expect(Number(count)).toBe(0)
  })
})
