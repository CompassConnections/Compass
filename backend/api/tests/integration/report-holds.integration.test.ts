// What reports do without a moderator (docs/automatic-moderation.md), against real Postgres: which
// reports count towards a hold, the two thresholds, what a moderator's decision clears, and the
// forum post two members report. The rule is one SQL query, so it is tested where SQL runs.
jest.mock('shared/encryption', () => ({
  encryptMessage: (plaintext: string) => ({
    ciphertext: Buffer.from(plaintext).toString('base64'),
    iv: 'iv',
    tag: 'tag',
  }),
  decryptMessage: ({ciphertext}: {ciphertext: string}) =>
    Buffer.from(ciphertext, 'base64').toString(),
}))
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

import {banUser} from 'api/ban-user'
import {createForumReply} from 'api/create-forum-reply'
import {createForumThread} from 'api/create-forum-thread'
import {editForumReply} from 'api/edit-forum-reply'
import {getForumThread} from 'api/get-forum-thread'
import {getForumThreads} from 'api/get-forum-threads'
import {AuthedUser} from 'api/helpers/endpoint'
import {insertPrivateMessage} from 'api/helpers/private-messages'
import {moderateForumReply, moderateForumThread} from 'api/moderate-forum'
import {report} from 'api/report'
import {reportForumPost} from 'api/report-forum-post'
import {resolveReport} from 'api/resolve-report'
import {sendDiscordMessage} from 'common/discord/core'
import {MAX_FORUM_REPLIES_PER_DAY_NEW_MEMBER} from 'common/forum'

import {getTestDb, resetDb, seedUser} from './helpers/db'

const ADMIN = 'admin'
// Established members: on Compass for a month.
const ANNA = 'anna'
const BEN = 'ben'
const CLEO = 'cleo'
// Joined today.
const NEWCOMER = 'newcomer'
// Joined ten days ago: past the first week, short of the fourteen days a counting reporter needs.
const RECENT = 'recent'

const as = (uid: string) => ({uid}) as AuthedUser
const call = (handler: any, props: unknown, uid: string) => handler(props, as(uid), {} as any)
const doc = (text: string) => ({
  type: 'doc',
  content: [{type: 'paragraph', content: [{type: 'text', text}]}],
})

const joined = (userId: string, daysAgo: number) =>
  getTestDb().none(
    `update users set created_time = now() - make_interval(days => $2) where id = $1`,
    [userId, daysAgo],
  )

/** `from` writes a first message to `to`: what makes a later report by `to` count. */
async function writes(from: string, to: string) {
  const pg = getTestDb()
  const {id} = await pg.one<{id: number}>(
    `insert into private_user_message_channels default values returning id`,
  )
  await pg.none(
    `insert into private_user_message_channel_members (channel_id, user_id, role, status)
     values ($1, $2, 'creator', 'joined'), ($1, $3, 'member', 'proposed')`,
    [id, from, to],
  )
  await insertPrivateMessage(doc('Hello'), id, from, 'private', pg)
  return id
}

let reportCount = 0
const reportMember = (reporter: string, reported: string, contentType = 'user') =>
  call(
    report,
    {contentType, contentId: `report-${++reportCount}`, contentOwnerId: reported},
    reporter,
  )

const standing = async (userId: string) => {
  const row = await getTestDb().one<{
    is_banned_from_posting: boolean | null
    ban_reason: string | null
    hold_cause: string | null
  }>(
    `select u.is_banned_from_posting, u.ban_reason, pu.data ->> 'holdCause' as hold_cause
     from users u join private_users pu on pu.id = u.id
     where u.id = $1`,
    [userId],
  )
  return {held: !!row.is_banned_from_posting, reason: row.ban_reason, cause: row.hold_cause}
}
const HELD_BY_REPORTS = {held: true, reason: 'under_review', cause: 'reports'}
const NOT_HELD = {held: false, reason: null, cause: null}

beforeEach(async () => {
  jest.mocked(sendDiscordMessage).mockClear()
  await resetDb()
  for (const id of [ADMIN, ANNA, BEN, CLEO, NEWCOMER, RECENT]) await seedUser(id)
  for (const id of [ADMIN, ANNA, BEN, CLEO]) await joined(id, 30)
  await joined(RECENT, 10)
})

describe('a report about an account in its first week', () => {
  it('puts it on hold at once, when it wrote to the established member who reports it', async () => {
    await writes(NEWCOMER, ANNA)
    const result = await reportMember(ANNA, NEWCOMER)

    // Before the response, and stored as a provisional hold that says why.
    expect(await standing(NEWCOMER)).toEqual(HELD_BY_REPORTS)

    await result.continue()
    expect(jest.mocked(sendDiscordMessage).mock.calls[0][0]).toContain('Automatic hold:')
  })

  it('does not count a member the account never wrote to', async () => {
    await reportMember(ANNA, NEWCOMER)
    expect(await standing(NEWCOMER)).toEqual(NOT_HELD)
  })

  it('does not count a conversation the reporter opened and got no message in', async () => {
    await writes(ANNA, NEWCOMER)
    await reportMember(ANNA, NEWCOMER)
    expect(await standing(NEWCOMER)).toEqual(NOT_HELD)
  })

  it('does not count a reporter who joined less than two weeks ago', async () => {
    await writes(NEWCOMER, RECENT)
    await reportMember(RECENT, NEWCOMER)
    expect(await standing(NEWCOMER)).toEqual(NOT_HELD)
  })

  it('does not count a reporter who is banned or on hold', async () => {
    await writes(NEWCOMER, ANNA)
    await getTestDb().none(
      `update users set is_banned_from_posting = true, ban_reason = 'under_review' where id = $1`,
      [ANNA],
    )
    await reportMember(ANNA, NEWCOMER)
    expect(await standing(NEWCOMER)).toEqual(NOT_HELD)
  })

  it('does not count a report naming them as the owner of other content', async () => {
    // The endpoint takes that owner from the client, so anyone could be named.
    await writes(NEWCOMER, ANNA)
    await reportMember(ANNA, NEWCOMER, 'comment')
    expect(await standing(NEWCOMER)).toEqual(NOT_HELD)
  })

  it('counts a report of one of its forum posts, with no message between the two', async () => {
    const {id} = await call(
      createForumThread,
      {category: 'using', title: 'Buy followers', content: doc('Cheap and fast')},
      NEWCOMER,
    )
    await call(reportForumPost, {threadId: id}, ANNA)
    expect(await standing(NEWCOMER)).toEqual(HELD_BY_REPORTS)
  })
})

describe('a report about an established account', () => {
  it('takes two different members', async () => {
    await writes(BEN, ANNA)
    await writes(BEN, CLEO)

    await reportMember(ANNA, BEN)
    expect(await standing(BEN)).toEqual(NOT_HELD)
    // The same member again is still one member.
    await reportMember(ANNA, BEN)
    expect(await standing(BEN)).toEqual(NOT_HELD)

    await reportMember(CLEO, BEN)
    expect(await standing(BEN)).toEqual(HELD_BY_REPORTS)
  })

  it('counts neither a report older than a week nor one already resolved', async () => {
    await writes(BEN, ANNA)
    await writes(BEN, CLEO)
    await writes(BEN, ADMIN)

    await reportMember(ANNA, BEN)
    await getTestDb().none(`update reports set created_time = now() - interval '8 days'`)
    await reportMember(CLEO, BEN)
    expect(await standing(BEN)).toEqual(NOT_HELD)

    // Cleo's is read and closed by a moderator: it is no longer waiting for anything.
    const {content_id} = await getTestDb().one(
      `select content_id from reports where user_id = $1`,
      [CLEO],
    )
    await call(resolveReport, {reportId: content_id}, ADMIN)
    await reportMember(ADMIN, BEN)
    expect(await standing(BEN)).toEqual(NOT_HELD)
  })

  it('is not held for its forum posts, however many members report them', async () => {
    const {id} = await call(
      createForumThread,
      {category: 'using', title: 'An opinion', content: doc('Which some dislike')},
      BEN,
    )
    await call(reportForumPost, {threadId: id}, ANNA)
    await call(reportForumPost, {threadId: id}, CLEO)
    expect(await standing(BEN)).toEqual(NOT_HELD)
  })

  it('is not held again by the reports a moderator had read when lifting the hold', async () => {
    await writes(BEN, ANNA)
    await writes(BEN, CLEO)
    await writes(BEN, ADMIN)
    await reportMember(ANNA, BEN)
    await reportMember(CLEO, BEN)
    expect(await standing(BEN)).toEqual(HELD_BY_REPORTS)

    await call(banUser, {userId: BEN, unban: true}, ADMIN)
    expect(await standing(BEN)).toEqual(NOT_HELD)

    // A third member reports after that: one new report, where two are needed. The two old ones
    // are still open, and no longer count.
    await getTestDb().none(`update users set created_time = now() - interval '30 days'`)
    await seedUser('dora')
    await joined('dora', 30)
    await writes(BEN, 'dora')
    await reportMember('dora', BEN)
    expect(await standing(BEN)).toEqual(NOT_HELD)
  })
})

describe('who is never held by reports', () => {
  it('staff', async () => {
    await getTestDb().none(`update users set created_time = now() where id = $1`, [ADMIN])
    await writes(ADMIN, ANNA)
    await reportMember(ANNA, ADMIN)
    expect(await standing(ADMIN)).toEqual(NOT_HELD)
  })

  it('an account already banned keeps the ban it has', async () => {
    await writes(NEWCOMER, ANNA)
    await getTestDb().none(
      `update users set is_banned_from_posting = true, ban_reason = 'confirmed_abuse' where id = $1`,
      [NEWCOMER],
    )
    await reportMember(ANNA, NEWCOMER)
    expect(await standing(NEWCOMER)).toMatchObject({held: true, reason: 'confirmed_abuse'})
  })
})

describe('a forum post two established members report', () => {
  const thread = async (author = BEN) =>
    (
      await call(
        createForumThread,
        {category: 'using', title: 'A thread', content: doc('Its body')},
        author,
      )
    ).id as number
  const reply = async (threadId: number, author: string, text = 'A reply') =>
    (await call(createForumReply, {threadId, content: doc(text)}, author)).id as number
  const replyAs = async (threadId: number, replyId: number, reader: string) =>
    (await call(getForumThread, {id: threadId}, reader)).replies.find((r: any) => r.id === replyId)

  it('is hidden until a moderator has read it, and says so', async () => {
    const id = await thread()
    const replyId = await reply(id, BEN, 'Something two members object to')

    await call(reportForumPost, {threadId: id, replyId}, ANNA)
    expect(await replyAs(id, replyId, CLEO)).toMatchObject({hidden: false})

    const second = await call(reportForumPost, {threadId: id, replyId}, CLEO)

    // Members are sent no text, and are told it was reports, not a moderator.
    expect(await replyAs(id, replyId, ANNA)).toMatchObject({
      hidden: true,
      hiddenByReports: true,
      content: null,
    })
    // Its author cannot edit it meanwhile, and is told why.
    await expect(
      call(editForumReply, {id: replyId, content: doc('Edited')}, BEN),
    ).rejects.toMatchObject({code: 403, message: expect.stringContaining('hidden after reports')})
    // The admin still reads it, to decide.
    expect((await replyAs(id, replyId, ADMIN)).content).not.toBeNull()

    await second.continue()
    expect(jest.mocked(sendDiscordMessage).mock.calls.at(-1)?.[0]).toContain('Hidden automatically')
  })

  it('stays up when the same member reports it twice, or the reporters are new', async () => {
    const id = await thread()
    const replyId = await reply(id, BEN)

    await call(reportForumPost, {threadId: id, replyId}, ANNA)
    await call(reportForumPost, {threadId: id, replyId}, ANNA)
    await call(reportForumPost, {threadId: id, replyId}, NEWCOMER)
    await call(reportForumPost, {threadId: id, replyId}, RECENT)

    expect(await replyAs(id, replyId, CLEO)).toMatchObject({hidden: false, hiddenByReports: false})
  })

  it('counts each post on its own: reply 1 is not hidden by a report of reply 12', async () => {
    const id = await thread()
    const replies: number[] = []
    for (let i = 0; i < 12; i++) replies.push(await reply(id, BEN, `Reply ${i}`))
    const [first] = replies
    const twelfth = replies[11]

    await call(reportForumPost, {threadId: id, replyId: first}, ANNA)
    await call(reportForumPost, {threadId: id, replyId: twelfth}, CLEO)

    expect(await replyAs(id, first, ADMIN)).toMatchObject({hidden: false})
    expect(await replyAs(id, twelfth, ADMIN)).toMatchObject({hidden: false})
  })

  it('is not hidden again once a moderator has restored it', async () => {
    const id = await thread()
    const replyId = await reply(id, BEN)
    await call(reportForumPost, {threadId: id, replyId}, ANNA)
    await call(reportForumPost, {threadId: id, replyId}, CLEO)
    expect(await replyAs(id, replyId, ANNA)).toMatchObject({hidden: true})

    await call(moderateForumReply, {id: replyId, hidden: false}, ADMIN)
    expect(await replyAs(id, replyId, ANNA)).toMatchObject({hidden: false, hiddenByReports: false})

    // Another established member reports it; the two earlier reports are still open.
    await seedUser('dora')
    await joined('dora', 30)
    await call(reportForumPost, {threadId: id, replyId}, 'dora')
    expect(await replyAs(id, replyId, ANNA)).toMatchObject({hidden: false})
  })

  it('reads "Removed by a moderator" once a moderator confirms the removal', async () => {
    const id = await thread()
    const replyId = await reply(id, BEN)
    await call(reportForumPost, {threadId: id, replyId}, ANNA)
    await call(reportForumPost, {threadId: id, replyId}, CLEO)

    await call(moderateForumReply, {id: replyId, hidden: true}, ADMIN)
    expect(await replyAs(id, replyId, ANNA)).toMatchObject({hidden: true, hiddenByReports: false})
  })

  it('hides a thread the same way: out of the list, without its title, taking no reply', async () => {
    const id = await thread()
    await call(reportForumPost, {threadId: id}, ANNA)
    await call(reportForumPost, {threadId: id}, CLEO)

    const page = await call(getForumThread, {id}, ANNA)
    expect(page.thread).toMatchObject({hidden: true, hiddenByReports: true, title: null})
    expect(page.cannotReplyReason).toBe('removed')
    const list = await call(getForumThreads, {}, ANNA)
    expect(list.threads.map((t: any) => t.id)).not.toContain(id)
    await expect(reply(id, ANNA)).rejects.toMatchObject({
      code: 403,
      message: expect.stringContaining('hidden after reports'),
    })

    // Locking or moving it decides nothing about the hide; restoring it does.
    await call(moderateForumThread, {id, locked: true}, ADMIN)
    expect((await call(getForumThread, {id}, ADMIN)).thread.hiddenByReports).toBe(true)
    await call(moderateForumThread, {id, hidden: false, locked: false}, ADMIN)
    expect((await call(getForumThread, {id}, ANNA)).thread).toMatchObject({
      hidden: false,
      hiddenByReports: false,
      title: 'A thread',
    })
  })
})

describe('forum replies in a member’s first week', () => {
  it('stop at ten a day, and not for a member past that week', async () => {
    const id = (
      await call(
        createForumThread,
        {category: 'using', title: 'A busy thread', content: doc('Its body')},
        ANNA,
      )
    ).id as number
    const say = (uid: string) => call(createForumReply, {threadId: id, content: doc('Hi')}, uid)

    for (let i = 0; i < MAX_FORUM_REPLIES_PER_DAY_NEW_MEMBER; i++) await say(NEWCOMER)
    await expect(say(NEWCOMER)).rejects.toMatchObject({
      code: 429,
      message: expect.stringContaining(`${MAX_FORUM_REPLIES_PER_DAY_NEW_MEMBER} replies a day`),
    })

    for (let i = 0; i <= MAX_FORUM_REPLIES_PER_DAY_NEW_MEMBER; i++) await say(RECENT)
  })
})
