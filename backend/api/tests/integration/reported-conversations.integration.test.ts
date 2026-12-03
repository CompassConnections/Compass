// Reported conversations against real Postgres (docs/reported-conversations.md): the copy made with
// the report, that later deletions and edits do not reach it, the admin read and its log, the refusals,
// the cascade on account deletion and the deletion 30 days after resolution. The handlers' branching
// is covered by the unit tests.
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
jest.mock('shared/helpers/auth', () => ({
  throwErrorIfNotAdmin: jest.fn(async (id: string) => {
    if (id !== 'admin') throw Object.assign(new Error('forbidden'), {code: 403})
  }),
}))

import {getReportConversation} from 'api/get-report-conversation'
import {getReports} from 'api/get-reports'
import {AuthedUser} from 'api/helpers/endpoint'
import {insertPrivateMessage} from 'api/helpers/private-messages'
import {purgeResolvedReportedConversations} from 'api/helpers/reported-conversations'
import {report} from 'api/report'
import {resolveReport} from 'api/resolve-report'
import {AdminReport, ReportedConversation} from 'common/reports'

import {getTestDb, resetDb, seedUser} from './helpers/db'

const A = 'anna'
const B = 'ben'
const C = 'cleo'
const ADMIN = 'admin'
const req = {} as any
const as = (uid: string) => ({uid}) as AuthedUser

const doc = (text: string) => ({
  type: 'doc',
  content: [{type: 'paragraph', content: [{type: 'text', text}]}],
})
const textOf = (m: ReportedConversation['messages'][number]) =>
  (m.content as any)?.content?.[0]?.content?.[0]?.text

async function channel(memberIds: string[]) {
  const pg = getTestDb()
  const {id} = await pg.one<{id: number}>(
    `insert into private_user_message_channels default values returning id`,
  )
  for (const [i, userId] of memberIds.entries()) {
    await pg.none(
      `insert into private_user_message_channel_members (channel_id, user_id, role, status)
       values ($1, $2, $3, $4)`,
      [id, userId, i === 0 ? 'creator' : 'member', 'joined'],
    )
  }
  return id
}

const say = async (channelId: number, userId: string, text: string) => {
  await insertPrivateMessage(doc(text), channelId, userId, 'private', getTestDb())
  return (
    await getTestDb().one<{id: number}>(
      `select id from private_user_messages where channel_id = $1 order by id desc limit 1`,
      [channelId],
    )
  ).id
}

const fileReport = (props: {id: string; channelId?: number; messageId?: number}) =>
  report(
    {
      contentType: 'user',
      contentId: props.id,
      contentOwnerId: B,
      description: 'Reasons: Commented on my looks',
      channelId: props.channelId,
      messageId: props.messageId,
    },
    as(A),
    req,
  )

const read = (reportId: string) =>
  getReportConversation({reportId}, as(ADMIN), req) as Promise<ReportedConversation>

describe('reported conversations', () => {
  beforeEach(async () => {
    await resetDb()
    for (const id of [A, B, C, ADMIN]) await seedUser(id)
  })

  it('freezes the thread at report time: later deletions, edits and messages do not reach it', async () => {
    const id = await channel([B, A])
    const first = await say(id, B, 'Hello Anna')
    const looks = await say(id, B, 'You look great in that photo')
    await say(id, A, 'Please stop')

    await fileReport({id: 'r1', channelId: id, messageId: looks})

    // What the reported person does afterwards.
    await getTestDb().none(`delete from private_user_messages where id = $1`, [looks])
    await getTestDb().none(
      `update private_user_messages set ciphertext = $2, is_edited = true where id = $1`,
      [first, Buffer.from(JSON.stringify(doc('Edited away'))).toString('base64')],
    )
    await say(id, B, 'Sent after the report')

    const copy = await read('r1')
    expect(copy.messages.map(textOf)).toEqual([
      'Hello Anna',
      'You look great in that photo',
      'Please stop',
    ])
    expect(copy.messages.every((m) => !m.isEdited)).toBe(true)
    expect(copy.anchorMessageId).toBe(looks)
    expect(copy.reporter.id).toBe(A)
    expect(copy.reported.id).toBe(B)
  })

  it('logs every reading, and lists the report with who read it', async () => {
    const id = await channel([B, A])
    await say(id, B, 'Hello')
    await fileReport({id: 'r1', channelId: id})
    await fileReport({id: 'r2'})

    await read('r1')
    await read('r1')

    const {reports} = (await getReports({}, as(ADMIN), req)) as {reports: AdminReport[]}
    const r1 = reports.find((r) => r.id === 'r1')!
    const r2 = reports.find((r) => r.id === 'r2')!
    expect(r1.conversation).toEqual({messageCount: 1, anchored: false, purgedTime: null})
    expect(r1.reads).toHaveLength(2)
    expect(r1.reads[0].admin?.id).toBe(ADMIN)
    expect(r2.conversation).toBeNull()
  })

  it('attaches a conversation the reporter closed, and refuses groups and strangers', async () => {
    const id = await channel([B, A])
    await say(id, B, 'Hello')
    await getTestDb().none(
      `update private_user_message_channel_members set status = 'left' where channel_id = $1 and user_id = $2`,
      [id, A],
    )
    await fileReport({id: 'closed', channelId: id})
    expect((await read('closed')).messages).toHaveLength(1)

    const group = await channel([B, A, C])
    await expect(fileReport({id: 'group', channelId: group})).rejects.toMatchObject({code: 400})

    const theirs = await channel([B, C])
    await expect(fileReport({id: 'theirs', channelId: theirs})).rejects.toMatchObject({code: 403})

    // A refusal writes nothing, the report included.
    const {count} = await getTestDb().one<{count: number}>(
      `select count(*)::int as count from reports where content_id in ('group', 'theirs')`,
    )
    expect(count).toBe(0)
  })

  it('locks the copy on resolution, deletes it 30 days later, and keeps the report and the log', async () => {
    const id = await channel([B, A])
    await say(id, B, 'Hello')
    await fileReport({id: 'r1', channelId: id})
    await read('r1')

    await resolveReport({reportId: 'r1', note: 'Banned'}, as(ADMIN), req)
    await expect(read('r1')).rejects.toMatchObject({code: 403})

    // Not yet due.
    expect(await purgeResolvedReportedConversations(getTestDb())).toBe(0)

    await getTestDb().none(
      `update reports set resolved_time = now() - interval '31 days' where content_id = 'r1'`,
    )
    expect(await purgeResolvedReportedConversations(getTestDb())).toBe(1)

    const left = await getTestDb().one<{messages: number; reads: number; reports: number}>(
      `select (select count(*)::int from report_conversation_messages) as messages,
              (select count(*)::int from report_conversation_reads)    as reads,
              (select count(*)::int from reports)                      as reports`,
    )
    expect(left).toEqual({messages: 0, reads: 1, reports: 1})

    // Reopened, the report is listed as open again, and the deleted copy stays deleted.
    await resolveReport({reportId: 'r1', reopen: true}, as(ADMIN), req)
    await expect(read('r1')).rejects.toMatchObject({code: 404})
  })

  it('removes the copy when either participant deletes their account, and keeps the report', async () => {
    const id = await channel([B, A])
    await say(id, B, 'Hello')
    await fileReport({id: 'r1', channelId: id})

    await getTestDb().none(`delete from users where id = $1`, [B])

    const left = await getTestDb().one<{conversations: number; messages: number; reports: number}>(
      `select (select count(*)::int from report_conversations)         as conversations,
              (select count(*)::int from report_conversation_messages) as messages,
              (select count(*)::int from reports)                      as reports`,
    )
    expect(left).toEqual({conversations: 0, messages: 0, reports: 1})
  })
})
