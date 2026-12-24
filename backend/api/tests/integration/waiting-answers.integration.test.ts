// First messages waiting for an answer against real Postgres (docs/waiting-answers.md): what the
// channel list says about who opened a conversation, and which conversations are due their one
// reminder. Both are decided in SQL.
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
  sendMobileNotifications: jest.fn(async () => undefined),
  sendWebNotifications: jest.fn(async () => undefined),
}))
jest.mock('email/functions/helpers', () => ({sendAnswerReminderEmail: jest.fn(async () => true)}))
jest.mock('shared/analytics', () => ({track: jest.fn()}))

import {getChannelMemberships} from 'api/get-channel-memberships'
import {AuthedUser} from 'api/helpers/endpoint'
import {insertPrivateMessage} from 'api/helpers/private-messages'
import {
  claimAnswerReminder,
  getAnswerReminderCandidates,
  sendAnswerReminders,
} from 'api/send-answer-reminders'
import {ANSWER_REMINDER_AFTER_DAYS, ANSWER_REMINDER_UNTIL_DAYS} from 'common/waiting-answers'
import {sendAnswerReminderEmail} from 'email/functions/helpers'
import {sendMobileNotifications, sendWebNotifications} from 'shared/mobile'

import {getTestDb, removeBlock, resetDb, seedBlock, seedUser} from './helpers/db'

const A = 'anna'
const B = 'ben'
const C = 'cleo'
const req = {} as any
const as = (uid: string) => ({uid}) as AuthedUser

const doc = (text: string) => ({
  type: 'doc',
  content: [{type: 'paragraph', content: [{type: 'text', text}]}],
})

/** A channel made `daysAgo` days ago, its members joined then (so nothing reads as muted). */
async function channel(memberIds: string[], daysAgo = 0) {
  const pg = getTestDb()
  const {id} = await pg.one<{id: number}>(
    `insert into private_user_message_channels (created_time)
     values (now() - make_interval(days => $1)) returning id`,
    [daysAgo],
  )
  for (const [i, userId] of memberIds.entries()) {
    await pg.none(
      `insert into private_user_message_channel_members
         (channel_id, user_id, role, status, created_time, notify_after_time)
       values ($1, $2, $3, $4, now() - make_interval(days => $5), now() - make_interval(days => $5))`,
      [id, userId, i === 0 ? 'creator' : 'member', i === 0 ? 'joined' : 'proposed', daysAgo],
    )
  }
  return id
}

/** A message written `daysAgo` days ago (and a few minutes after the channel was made). */
async function say(channelId: number, userId: string, text: string, daysAgo = 0) {
  const pg = getTestDb()
  await insertPrivateMessage(doc(text), channelId, userId, 'private', pg)
  await pg.none(
    `update private_user_messages
     set created_time = now() - make_interval(days => $3) + interval '5 minutes'
     where id = (select max(id) from private_user_messages where channel_id = $1 and user_id = $2)`,
    [channelId, userId, daysAgo],
  )
}

/** Ben wrote to Anna `daysAgo` days ago, and she has not answered. */
async function opener(daysAgo: number, from = B, to = A) {
  const id = await channel([from, to], daysAgo)
  await say(id, from, 'Hello, your bio about climbing caught my eye.', daysAgo)
  return id
}

const due = async () =>
  (await getAnswerReminderCandidates(getTestDb(), 100)).map((c) => Number(c.channel_id))

const setPrivate = (userId: string, data: Record<string, unknown>) =>
  getTestDb().none(`update private_users set data = data || $2::jsonb where id = $1`, [
    userId,
    JSON.stringify(data),
  ])

describe('waiting answers', () => {
  beforeEach(async () => {
    await resetDb()
    jest.clearAllMocks()
    for (const id of [A, B, C]) {
      await seedUser(id)
      await setPrivate(id, {email: `${id}@compassmeet.test`, notificationPreferences: {}})
    }
  })

  it('tells the channel list who opened a conversation, when, and whether the caller wrote', async () => {
    const id = await opener(2)
    const list = async (uid: string) =>
      ((await getChannelMemberships({limit: 100}, as(uid), req)) as {channels: any[]}).channels

    const [forAnna] = await list(A)
    expect(Number(forAnna.channel_id)).toBe(id)
    expect(forAnna.first_message_user_id).toBe(B)
    expect(forAnna.has_written).toBe(false)
    const opened = new Date(forAnna.first_message_time).getTime()
    expect(Date.now() - opened).toBeGreaterThan(1.9 * 24 * 60 * 60 * 1000)
    expect(Date.now() - opened).toBeLessThan(2.1 * 24 * 60 * 60 * 1000)

    const [forBen] = await list(B)
    expect(forBen.first_message_user_id).toBe(B)
    expect(forBen.has_written).toBe(true)

    await say(id, A, 'Thank you for writing.')
    expect((await list(A))[0].has_written).toBe(true)
    // Still Ben's conversation: the first message does not change.
    expect((await list(A))[0].first_message_user_id).toBe(B)
  })

  // The days come from the constants, so that changing the window does not break the test.
  it('reminds about a first message inside the reminder window, oldest first, to its receiver', async () => {
    await opener(ANSWER_REMINDER_AFTER_DAYS - 1)
    const justDue = await opener(ANSWER_REMINDER_AFTER_DAYS + 1, B, A)
    await opener(ANSWER_REMINDER_UNTIL_DAYS + 2, C, A)
    const nearTheEnd = await opener(ANSWER_REMINDER_UNTIL_DAYS - 1, C, A)

    const candidates = await getAnswerReminderCandidates(getTestDb(), 100)
    expect(candidates.map((c) => Number(c.channel_id))).toEqual([nearTheEnd, justDue])
    expect(candidates[0].opener_id).toBe(C)
    expect(candidates[0].receiver_id).toBe(A)
    expect(candidates[1].opener_id).toBe(B)
    expect(candidates[1].receiver_id).toBe(A)
  })

  it('leaves out a conversation that was answered, declined or closed', async () => {
    const answered = await opener(4)
    await say(answered, A, 'Thank you, not for me.', 3)
    expect(await due()).toEqual([])

    const closedByReceiver = await opener(4, C, A)
    expect(await due()).toEqual([closedByReceiver])
    await getTestDb().none(
      `update private_user_message_channel_members set status = 'left' where channel_id = $1 and user_id = $2`,
      [closedByReceiver, A],
    )
    expect(await due()).toEqual([])
  })

  it('leaves out a muted conversation, a banned member, a reported sender and a group', async () => {
    const pg = getTestDb()
    const muted = await opener(4)
    expect(await due()).toEqual([muted])
    await pg.none(
      `update private_user_message_channel_members set notify_after_time = now() + interval '1 day'
       where channel_id = $1 and user_id = $2`,
      [muted, A],
    )
    expect(await due()).toEqual([])

    const fromBanned = await opener(4, C, A)
    expect(await due()).toEqual([fromBanned])
    await pg.none(`update users set is_banned_from_posting = true where id = $1`, [C])
    expect(await due()).toEqual([])
    await pg.none(`update users set is_banned_from_posting = false where id = $1`, [C])

    await pg.none(
      `insert into reports (user_id, content_owner_id, content_type, content_id)
       values ($1, $2, 'user', $2)`,
      [A, C],
    )
    expect(await due()).toEqual([])

    const group = await channel([B, A, C], 4)
    await say(group, B, 'Hi both', 4)
    expect(await due()).toEqual([])
  })

  it('claims a conversation once', async () => {
    const id = await opener(4)
    expect(await claimAnswerReminder(getTestDb(), id)).toBe(true)
    expect(await claimAnswerReminder(getTestDb(), id)).toBe(false)
    expect(await due()).toEqual([])
  })

  it('sends one reminder, by email and push, and none on a second run', async () => {
    const id = await opener(4)

    expect(await sendAnswerReminders({dryRun: true})).toMatchObject({reminded: 1, dryRun: true})
    expect(sendAnswerReminderEmail).not.toHaveBeenCalled()
    expect(await due()).toEqual([id])

    expect(await sendAnswerReminders()).toMatchObject({candidates: 1, reminded: 1, skipped: 0})
    expect(sendAnswerReminderEmail).toHaveBeenCalledTimes(1)
    const [privateUser, from, to, channelId, days] = (sendAnswerReminderEmail as jest.Mock).mock
      .calls[0]
    expect(privateUser.id).toBe(A)
    expect(from.id).toBe(B)
    expect(to.id).toBe(A)
    expect(Number(channelId)).toBe(id)
    expect(days).toBe(3)
    expect(sendWebNotifications).toHaveBeenCalledTimes(1)
    expect(sendMobileNotifications).toHaveBeenCalledTimes(1)
    expect((sendMobileNotifications as jest.Mock).mock.calls[0][2]).toMatchObject({
      title: `Name ${B}`,
      url: `/messages/${id}`,
    })

    expect(await sendAnswerReminders()).toMatchObject({candidates: 0, reminded: 0})
    expect(sendAnswerReminderEmail).toHaveBeenCalledTimes(1)
  })

  it('reminds nobody across a block, and follows the settings for new messages', async () => {
    const blocked = await opener(4)
    await seedBlock(A, B)
    expect(await sendAnswerReminders()).toMatchObject({candidates: 1, reminded: 0, skipped: 1})
    expect(sendAnswerReminderEmail).not.toHaveBeenCalled()
    // Left unclaimed: the window closes by itself.
    expect(await due()).toEqual([blocked])

    await removeBlock(A, B)
    await setPrivate(A, {notificationPreferences: {new_message: ['mobile']}})
    expect(await sendAnswerReminders()).toMatchObject({reminded: 1})
    expect(sendAnswerReminderEmail).not.toHaveBeenCalled()
    expect(sendWebNotifications).not.toHaveBeenCalled()
    expect(sendMobileNotifications).toHaveBeenCalledTimes(1)
  })
})
