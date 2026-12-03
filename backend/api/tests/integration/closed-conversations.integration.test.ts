// Closed conversations against real Postgres (docs/closed-conversations.md): the SQL that decides who
// reads what, which conversations are listed, the one-way contact rule, and the decline in one
// transaction. The handlers' branching is covered by the unit tests.
jest.mock('shared/encryption', () => ({
  // Readable stand-ins: what is stored is irrelevant here, only that it round-trips.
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

import {declineFirstMessage} from 'api/decline-first-message'
import {getChannelMemberships} from 'api/get-channel-memberships'
import {getLastMessages} from 'api/get-last-messages'
import {getChannelMessages} from 'api/get-private-messages'
import {closedOnBy} from 'api/helpers/blocks'
import {AuthedUser} from 'api/helpers/endpoint'
import {insertPrivateMessage} from 'api/helpers/private-messages'
import {leavePrivateUserMessageChannel} from 'api/leave-private-user-message-channel'
import {reopenPrivateUserMessageChannel} from 'api/reopen-private-user-message-channel'

import {getTestDb, resetDb, seedUser} from './helpers/db'

const A = 'anna'
const B = 'ben'
const C = 'cleo'
const req = {} as any
const as = (uid: string) => ({uid}) as AuthedUser

const doc = (text: string) => ({
  type: 'doc',
  content: [{type: 'paragraph', content: [{type: 'text', text}]}],
})

async function channel(memberIds: string[]) {
  const pg = getTestDb()
  const {id} = await pg.one<{id: number}>(
    `insert into private_user_message_channels default values returning id`,
  )
  for (const [i, userId] of memberIds.entries()) {
    await pg.none(
      `insert into private_user_message_channel_members (channel_id, user_id, role, status)
       values ($1, $2, $3, $4)`,
      [id, userId, i === 0 ? 'creator' : 'member', i === 0 ? 'joined' : 'proposed'],
    )
  }
  return id
}

const say = (channelId: number, userId: string, text: string) =>
  insertPrivateMessage(doc(text), channelId, userId, 'private', getTestDb())

const statusOf = async (channelId: number, userId: string) =>
  (
    await getTestDb().one<{status: string}>(
      `select status from private_user_message_channel_members where channel_id = $1 and user_id = $2`,
      [channelId, userId],
    )
  ).status

const listed = async (uid: string, includeClosed?: boolean) =>
  (
    (await getChannelMemberships({limit: 100, includeClosed}, as(uid), req)) as {
      channels: {channel_id: number}[]
    }
  ).channels.map((c) => Number(c.channel_id))

describe('closed conversations', () => {
  beforeEach(async () => {
    await resetDb()
    for (const id of [A, B, C]) await seedUser(id)
  })

  it('lets the closer read a closed 1:1 conversation and lists it only when asked', async () => {
    const id = await channel([B, A])
    await say(id, B, 'Hello Anna, your bio about climbing caught my eye.')
    await leavePrivateUserMessageChannel({channelId: id}, as(A), req)
    expect(await statusOf(id, A)).toBe('left')

    const messages = await getChannelMessages({channelId: id, limit: 10, userId: A})
    expect(messages).toHaveLength(1)
    expect(await listed(A)).toEqual([])
    expect(await listed(A, true)).toEqual([id])
    expect(Object.keys(await getLastMessages({}, as(A), req)).map(Number)).toEqual([id])
    // The other side still has it, either way.
    expect(await listed(B)).toEqual([id])
  })

  it('keeps a group as it was: whoever left reads nothing and is never listed', async () => {
    const id = await channel([B, A, C])
    await say(id, B, 'Hi both')
    await leavePrivateUserMessageChannel({channelId: id}, as(A), req)

    expect(await getChannelMessages({channelId: id, limit: 10, userId: A})).toEqual([])
    expect(await listed(A, true)).toEqual([])
    // Leaving a group puts no contact rule on anyone.
    expect(await closedOnBy(B, [A])).toEqual([])
  })

  it('applies the contact rule one way only, and lifts it on reopen', async () => {
    const id = await channel([B, A])
    await say(id, B, 'Hello Anna')
    await leavePrivateUserMessageChannel({channelId: id}, as(A), req)

    expect(await closedOnBy(B, [A, C])).toEqual([A])
    expect(await closedOnBy(A, [B])).toEqual([])

    await reopenPrivateUserMessageChannel({channelId: id}, as(A), req)
    expect(await statusOf(id, A)).toBe('joined')
    expect(await closedOnBy(B, [A])).toEqual([])
  })

  it('declines in one step: the message is marked, the conversation closed, the facts follow', async () => {
    const id = await channel([B, A])
    await insertPrivateMessage(doc('Hello Anna'), id, B, 'private', getTestDb(), {
      opener: {reviewPassed: true, shortNoWelcome: true},
    })

    const before = ((await getChannelMemberships({limit: 1, channelId: id}, as(A), req)) as any)
      .channels[0]
    expect(before).toMatchObject({
      status: 'proposed',
      opener_review_passed: true,
      short_no_welcome: true,
      first_message_user_id: B,
      has_written: false,
      closed_after_exchange: false,
    })

    await declineFirstMessage({channelId: id, content: doc('Not a fit, all the best.')}, as(A), req)

    expect(await statusOf(id, A)).toBe('left')
    const [decline] = await getChannelMessages({channelId: id, limit: 1, userId: B})
    expect(decline).toMatchObject({userId: A, kind: 'decline', visibility: 'private'})

    // The sender sees a conversation closed right away: the decline is not an exchange.
    const seenByB = ((await getChannelMemberships({limit: 1, channelId: id}, as(B), req)) as any)
      .channels[0]
    expect(seenByB.closed_after_exchange).toBe(false)

    // A second decline is refused: the conversation is closed and Anna has written.
    await expect(
      declineFirstMessage({channelId: id, content: doc('again')}, as(A), req),
    ).rejects.toThrow()
  })

  it('tells "closed after an exchange" from "closed right away"', async () => {
    const id = await channel([B, A])
    await say(id, B, 'Hello Anna')
    await say(id, A, 'Hi Ben, thanks!')
    await leavePrivateUserMessageChannel({channelId: id}, as(A), req)

    const seenByB = ((await getChannelMemberships({limit: 1, channelId: id}, as(B), req)) as any)
      .channels[0]
    expect(seenByB.closed_after_exchange).toBe(true)
  })
})
