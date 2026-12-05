jest.mock('shared/supabase/init')
jest.mock('shared/helpers/auth')
jest.mock('shared/supabase/messages')

import {getReportConversation} from 'api/get-report-conversation'
import {getReports} from 'api/get-reports'
import {purgeResolvedReportedConversations} from 'api/helpers/reported-conversations'
import {resolveReport} from 'api/resolve-report'
import {AdminReport, ReportedConversation} from 'common/reports'
import * as authHelpers from 'shared/helpers/auth'
import * as supabaseInit from 'shared/supabase/init'
import * as messages from 'shared/supabase/messages'

// The admin side of reported conversations (docs/reported-conversations.md): the list, the logged
// read of the copy, resolution, and the deletion of the copy 30 days after it.
const auth = {uid: 'admin'} as any
const req = {} as any
const doc = (text: string) => ({
  type: 'doc',
  content: [{type: 'paragraph', content: [{type: 'text', text}]}],
})

let pg: any

beforeEach(() => {
  jest.resetAllMocks()
  pg = {
    manyOrNone: jest.fn().mockResolvedValue([]),
    oneOrNone: jest.fn(),
    one: jest.fn(),
    none: jest.fn(),
    map: jest.fn(),
    tx: jest.fn((fn: (tx: any) => Promise<unknown>) => fn(pg)),
  }
  ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(pg)
  ;(authHelpers.throwErrorIfNotAdmin as jest.Mock).mockResolvedValue(undefined)
})

describe('getReportConversation', () => {
  const copy = {
    report_id: 'r1',
    channel_id: '42',
    anchor_message_id: '11',
    created_time: new Date('2026-12-01T10:00:00Z'),
    purged_time: null,
    resolved_time: null,
    reporter_id: 'ana',
    reporter_name: 'Ana',
    reporter_username: 'ana',
    reporter_avatar_url: null,
    reported_id: 'bo',
    reported_name: 'Bo',
    reported_username: 'bo',
    reported_avatar_url: 'https://x/bo.png',
  }
  const row = {
    message_id: '11',
    user_id: 'bo',
    created_time: new Date('2026-11-30T10:00:00Z'),
    kind: null,
    ciphertext: 'c',
    iv: 'i',
    tag: 't',
    is_edited: true,
    edited_at: new Date('2026-11-30T11:00:00Z'),
  }

  it('refuses anyone who is not an admin, before reading or logging anything', async () => {
    ;(authHelpers.throwErrorIfNotAdmin as jest.Mock).mockRejectedValue(new Error('forbidden'))
    await expect(getReportConversation({reportId: 'r1'}, auth, req)).rejects.toThrow('forbidden')
    expect(pg.oneOrNone).not.toHaveBeenCalled()
    expect(pg.none).not.toHaveBeenCalled()
  })

  it('logs the reading before it reads a message, then returns the copy decrypted', async () => {
    pg.oneOrNone.mockResolvedValue(copy)
    const order: string[] = []
    pg.none.mockImplementation(async () => order.push('log'))
    pg.manyOrNone.mockImplementation(async () => {
      order.push('messages')
      return [row]
    })
    ;(messages.getDecryptedMessage as jest.Mock).mockReturnValue(doc('Hello'))

    const result = (await getReportConversation(
      {reportId: 'r1'},
      auth,
      req,
    )) as ReportedConversation

    expect(order).toEqual(['log', 'messages'])
    expect(pg.none).toHaveBeenCalledWith(
      expect.stringContaining('insert into report_conversation_reads'),
      {reportId: 'r1', adminId: 'admin'},
    )
    expect(result).toEqual({
      reportId: 'r1',
      frozenTime: copy.created_time.valueOf(),
      channelId: 42,
      anchorMessageId: 11,
      reporter: {id: 'ana', name: 'Ana', username: 'ana', avatarUrl: undefined},
      reported: {id: 'bo', name: 'Bo', username: 'bo', avatarUrl: 'https://x/bo.png'},
      messages: [
        {
          id: 11,
          userId: 'bo',
          createdTime: row.created_time.valueOf(),
          content: doc('Hello'),
          isEdited: true,
          editedTime: row.edited_at.valueOf(),
          kind: null,
        },
      ],
    })
  })

  it('keeps the rest of the conversation when one message cannot be decrypted', async () => {
    pg.oneOrNone.mockResolvedValue(copy)
    pg.manyOrNone.mockResolvedValue([row, {...row, message_id: '12'}])
    ;(messages.getDecryptedMessage as jest.Mock)
      .mockImplementationOnce(() => {
        throw new Error('bad tag')
      })
      .mockReturnValueOnce(doc('Second'))

    const result = (await getReportConversation(
      {reportId: 'r1'},
      auth,
      req,
    )) as ReportedConversation
    expect(result.messages.map((m) => m.content)).toEqual([null, doc('Second')])
  })

  it('refuses a resolved report without logging a read', async () => {
    pg.oneOrNone.mockResolvedValue({...copy, resolved_time: new Date()})
    await expect(getReportConversation({reportId: 'r1'}, auth, req)).rejects.toMatchObject({
      code: 403,
    })
    expect(pg.none).not.toHaveBeenCalled()
    expect(pg.manyOrNone).not.toHaveBeenCalled()
  })

  it('answers 404 for a report with no conversation, or one whose copy is deleted', async () => {
    pg.oneOrNone.mockResolvedValueOnce(null)
    await expect(getReportConversation({reportId: 'r1'}, auth, req)).rejects.toMatchObject({
      code: 404,
    })
    pg.oneOrNone.mockResolvedValueOnce({...copy, purged_time: new Date()})
    await expect(getReportConversation({reportId: 'r1'}, auth, req)).rejects.toMatchObject({
      code: 404,
    })
    expect(pg.none).not.toHaveBeenCalled()
  })
})

describe('getReports', () => {
  const base = {
    content_id: 'r1',
    created_time: new Date('2026-12-01T10:00:00Z'),
    content_type: 'user',
    description: 'Reasons: Spam',
    reporter: {id: 'ana', name: 'Ana', username: 'ana', avatar_url: null},
    reported: {id: 'bo', name: 'Bo', username: 'bo', avatar_url: 'https://x/bo.png'},
    message_count: null,
    anchor_message_id: null,
    purged_time: null,
    has_conversation: false,
    resolved_time: null,
    resolution_note: null,
    resolver: null,
    reads: null,
  }

  beforeEach(() => {
    pg.one.mockResolvedValue({matching: 1, open: 1, total: 3})
  })

  it('refuses anyone who is not an admin', async () => {
    ;(authHelpers.throwErrorIfNotAdmin as jest.Mock).mockRejectedValue(new Error('forbidden'))
    await expect(getReports({}, auth, req)).rejects.toThrow('forbidden')
    expect(pg.manyOrNone).not.toHaveBeenCalled()
  })

  it('returns a report with no conversation and no resolution', async () => {
    pg.manyOrNone.mockResolvedValue([base])
    const result = await getReports({}, auth, req)
    expect(result).toEqual({
      reports: [
        {
          id: 'r1',
          createdTime: base.created_time.valueOf(),
          contentType: 'user',
          description: 'Reasons: Spam',
          reporter: {id: 'ana', name: 'Ana', username: 'ana', avatarUrl: undefined},
          reported: {id: 'bo', name: 'Bo', username: 'bo', avatarUrl: 'https://x/bo.png'},
          conversation: null,
          resolution: null,
          forumPost: null,
          reads: [],
        },
      ],
      matching: 1,
      open: 1,
      total: 3,
    })
  })

  it('returns the conversation, the resolution and who read it', async () => {
    pg.manyOrNone.mockResolvedValue([
      {
        ...base,
        has_conversation: true,
        message_count: 5,
        anchor_message_id: '9',
        resolved_time: new Date('2026-12-02T10:00:00Z'),
        resolution_note: 'Banned',
        resolver: {id: 'admin', name: 'Martin', username: 'martin', avatar_url: null},
        reads: [{admin: null, time: '2026-12-01T12:00:00Z'}],
      },
    ])
    const {reports} = (await getReports({}, auth, req)) as {reports: AdminReport[]}
    expect(reports[0].conversation).toEqual({messageCount: 5, anchored: true, purgedTime: null})
    expect(reports[0].resolution).toEqual({
      time: new Date('2026-12-02T10:00:00Z').valueOf(),
      by: {id: 'admin', name: 'Martin', username: 'martin', avatarUrl: undefined},
      note: 'Banned',
    })
    expect(reports[0].reads).toEqual([
      {admin: null, time: new Date('2026-12-01T12:00:00Z').valueOf()},
    ])
  })

  it('passes the status as a parameter, with "all" as no filter', async () => {
    await getReports({status: 'resolved', limit: 100}, auth, req)
    expect(pg.manyOrNone.mock.calls[0][1]).toEqual({status: 'resolved', limit: 100})
    await getReports({status: 'all'}, auth, req)
    expect(pg.manyOrNone.mock.calls[1][1]).toEqual({status: null, limit: 50})
  })
})

describe('resolveReport', () => {
  it('refuses anyone who is not an admin', async () => {
    ;(authHelpers.throwErrorIfNotAdmin as jest.Mock).mockRejectedValue(new Error('forbidden'))
    await expect(resolveReport({reportId: 'r1'}, auth, req)).rejects.toThrow('forbidden')
    expect(pg.oneOrNone).not.toHaveBeenCalled()
  })

  it('records who resolved it, keeping a first resolution', async () => {
    pg.oneOrNone.mockResolvedValue({content_id: 'r1'})
    await resolveReport({reportId: 'r1', note: 'Banned'}, auth, req)
    const [sql, params] = pg.oneOrNone.mock.calls[0]
    expect(sql).toContain('coalesce(resolved_time, now())')
    expect(params).toEqual({reportId: 'r1', adminId: 'admin', note: 'Banned'})
  })

  it('reopens a resolved report', async () => {
    pg.oneOrNone.mockResolvedValue({content_id: 'r1'})
    await resolveReport({reportId: 'r1', reopen: true}, auth, req)
    expect(pg.oneOrNone.mock.calls[0][0]).toContain('resolved_time   = null')
  })

  it('answers 404 for an unknown report', async () => {
    pg.oneOrNone.mockResolvedValue(null)
    await expect(resolveReport({reportId: 'nope'}, auth, req)).rejects.toMatchObject({code: 404})
  })
})

describe('purgeResolvedReportedConversations', () => {
  it('deletes the messages of copies resolved 30 days ago and marks them purged', async () => {
    pg.map.mockResolvedValue(['r1', 'r2'])
    expect(await purgeResolvedReportedConversations(pg)).toBe(2)
    expect(pg.map.mock.calls[0][1]).toEqual({days: 30})
    expect(pg.none).toHaveBeenCalledWith(
      expect.stringContaining('delete from report_conversation_messages'),
      {due: ['r1', 'r2']},
    )
    expect(pg.none).toHaveBeenCalledWith(expect.stringContaining('set purged_time = now()'), {
      due: ['r1', 'r2'],
    })
  })

  it('does nothing when no copy is due', async () => {
    pg.map.mockResolvedValue([])
    expect(await purgeResolvedReportedConversations(pg)).toBe(0)
    expect(pg.none).not.toHaveBeenCalled()
  })
})
