// Who a message notifies, read from the member rows of real Postgres (docs/push-notifications.md,
// "Group conversations"): every member of a group who is still in it and has not muted it, by push
// only; and the other member of a 1:1 conversation, as before. What the pushes carry is covered by
// the unit tests (message-push-actions.unit.test.ts).
jest.mock('shared/encryption', () => ({
  encryptMessage: (plaintext: string) => ({
    ciphertext: Buffer.from(plaintext).toString('base64'),
    iv: 'iv',
    tag: 'tag',
  }),
}))
jest.mock('shared/websockets/server', () => ({broadcast: jest.fn(), broadcastMulti: jest.fn()}))
jest.mock('shared/mobile', () => ({
  sendMobileNotifications: jest.fn(),
  sendWebNotifications: jest.fn(),
}))
jest.mock('email/functions/helpers', () => ({sendNewMessageEmail: jest.fn()}))
jest.mock('shared/analytics', () => ({track: jest.fn()}))

import {
  insertPrivateMessage,
  notifyOtherUserInChannelIfInactive,
} from 'api/helpers/private-messages'
import {User} from 'common/user'
import {sendNewMessageEmail} from 'email/functions/helpers'
import {sendMobileNotifications, sendWebNotifications} from 'shared/mobile'

import {getTestDb, resetDb, seedUser} from './helpers/db'

const NAMES: Record<string, string> = {
  anna: 'Anna Berg',
  ben: 'Ben Okafor',
  cleo: 'Cleo',
  dev: 'Dev Patel',
  eli: 'Eli',
}
const anna = {id: 'anna', name: NAMES.anna, username: 'anna', avatarUrl: 'https://x/a.jpg'} as User

const doc = (text: string) => ({
  type: 'doc',
  content: [{type: 'paragraph', content: [{type: 'text', text}]}],
})

/** A channel with these members, in this order; the first is its creator. */
async function channel(members: {id: string; status?: string; mutedFor?: string}[]) {
  const pg = getTestDb()
  const {id} = await pg.one<{id: number}>(
    `insert into private_user_message_channels default values returning id`,
  )
  for (const [index, member] of members.entries()) {
    await pg.none(
      `insert into private_user_message_channel_members (channel_id, user_id, role, status)
       values ($1, $2, $3, $4)`,
      [id, member.id, index === 0 ? 'creator' : 'member', member.status ?? 'joined'],
    )
    if (member.mutedFor) {
      await pg.none(
        `update private_user_message_channel_members
         set notify_after_time = now() + $3::interval
         where channel_id = $1 and user_id = $2`,
        [id, member.id, member.mutedFor],
      )
    }
  }
  return id
}

const pushed = (mock: unknown) =>
  (mock as jest.Mock).mock.calls.map(([, userId]) => userId as string).sort()
const mobilePayload = (userId: string) =>
  (sendMobileNotifications as jest.Mock).mock.calls.find(([, id]) => id === userId)?.[2]

describe('who a private message notifies', () => {
  beforeEach(async () => {
    jest.clearAllMocks()
    await resetDb()
    for (const id of Object.keys(NAMES)) await seedUser(id, {user: {name: NAMES[id]}})
  })

  it('pushes a group message to the members still in it who have not muted it, with no email', async () => {
    const id = await channel([
      {id: 'anna'},
      {id: 'ben'},
      {id: 'cleo', mutedFor: '1 day'},
      {id: 'dev', status: 'left'},
      // A mute that has ended is no mute.
      {id: 'eli', status: 'proposed', mutedFor: '-1 hour'},
    ])
    await insertPrivateMessage(doc('Hike on Saturday?'), id, 'anna', 'private', getTestDb())
    await notifyOtherUserInChannelIfInactive(id, anna, doc('Hike on Saturday?'), getTestDb())

    expect(pushed(sendMobileNotifications)).toEqual(['ben', 'eli'])
    expect(pushed(sendWebNotifications)).toEqual(['ben', 'eli'])
    // Titled as each receiver's app names the conversation: the others still in it, in the order
    // they joined. Cleo muted it and is still a member; Dev left.
    expect(mobilePayload('ben')).toMatchObject({
      title: 'Anna, Cleo & 1 more',
      body: 'Anna: Hike on Saturday?',
      replyChannelId: id,
    })
    expect(mobilePayload('eli').title).toBe('Anna, Ben & 1 more')
    // Its first message of the day, which a 1:1 conversation would email.
    expect(sendNewMessageEmail).not.toBeCalled()
  })

  it('does not email a group that shrank to two members', async () => {
    const id = await channel([{id: 'anna'}, {id: 'ben'}, {id: 'cleo', status: 'left'}])
    await insertPrivateMessage(doc('Still here?'), id, 'anna', 'private', getTestDb())
    await notifyOtherUserInChannelIfInactive(id, anna, doc('Still here?'), getTestDb())

    expect(pushed(sendMobileNotifications)).toEqual(['ben'])
    // The sender is the whole conversation for Ben: their name and photo, as in a 1:1.
    expect(mobilePayload('ben')).toMatchObject({
      title: 'Anna Berg',
      body: 'Still here?',
      avatarUrl: anna.avatarUrl,
    })
    expect(sendNewMessageEmail).not.toBeCalled()
  })

  it('pushes and emails the other member of a 1:1 conversation, as before', async () => {
    const id = await channel([{id: 'anna'}, {id: 'ben', status: 'proposed'}])
    await insertPrivateMessage(doc('Hello Ben'), id, 'anna', 'private', getTestDb())
    await notifyOtherUserInChannelIfInactive(id, anna, doc('Hello Ben'), getTestDb(), {
      opener: true,
    })

    expect(pushed(sendMobileNotifications)).toEqual(['ben'])
    expect(mobilePayload('ben')).toMatchObject({
      title: 'Anna Berg',
      body: 'Hello Ben',
      avatarUrl: anna.avatarUrl,
      replyChannelId: id,
      profilePath: '/anna',
    })
    expect(sendNewMessageEmail).toBeCalledTimes(1)
  })

  it('tells nobody in a 1:1 conversation the other member muted or closed', async () => {
    const muted = await channel([{id: 'anna'}, {id: 'ben', mutedFor: '8 hours'}])
    await notifyOtherUserInChannelIfInactive(muted, anna, doc('Hi'), getTestDb())
    const closed = await channel([{id: 'anna'}, {id: 'cleo', status: 'left'}])
    await notifyOtherUserInChannelIfInactive(closed, anna, doc('Hi'), getTestDb())

    expect(sendMobileNotifications).not.toBeCalled()
    expect(sendWebNotifications).not.toBeCalled()
    expect(sendNewMessageEmail).not.toBeCalled()
  })
})
