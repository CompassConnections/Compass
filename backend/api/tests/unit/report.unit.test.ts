import {AuthedUser} from 'api/helpers/endpoint'
import {holdIfReportedEnough} from 'api/helpers/report-holds'
import {report} from 'api/report'
import {sendDiscordMessage} from 'common/discord/core'
import {sqlMatch} from 'common/test-utils'
import * as supabaseInit from 'shared/supabase/init'
import * as supabaseUtils from 'shared/supabase/utils'

jest.mock('shared/supabase/init')
jest.mock('shared/supabase/utils')
jest.mock('common/discord/core')
// The rule itself is tested against real Postgres (report-holds.integration.test.ts); here only
// that the report asks, before answering, and says on Discord when a hold was placed.
jest.mock('api/helpers/report-holds', () => ({
  ...jest.requireActual('api/helpers/report-holds'),
  holdIfReportedEnough: jest.fn(),
}))

describe('report', () => {
  let mockPg: any
  let mockTx: any
  const mockAuth = {uid: '321'} as AuthedUser
  const mockReq = {} as any
  const mockReporter = {id: '321', name: 'mockName', username: 'mockUsername'}
  const mockReported = {
    id: 'mockContentOwnerId',
    name: 'mockNameReported',
    username: 'mockUsernameReported',
  }
  const mockBody = {
    contentOwnerId: 'mockContentOwnerId',
    contentType: 'user' as 'user' | 'comment' | 'contract',
    contentId: 'mockContentId',
    description: 'Reasons: Spam, they keep messaging me',
  }
  // What `assertReportableConversation` reads for a channel both people are in, with two members.
  const reportable = {member_count: 2, reporter_in: true, reported_in: true, message_in: true}

  beforeEach(() => {
    jest.resetAllMocks()
    mockTx = {none: jest.fn(), one: jest.fn()}
    mockPg = {
      oneOrNone: jest.fn(),
      one: jest.fn(),
      tx: jest.fn((fn: (tx: any) => Promise<unknown>) => fn(mockTx)),
    }
    ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(mockPg)
    ;(supabaseUtils.insert as jest.Mock).mockResolvedValue(null)
    jest.mocked(holdIfReportedEnough).mockResolvedValue(null)
  })
  afterEach(() => {
    jest.restoreAllMocks()
  })

  describe('when given valid input', () => {
    it('should successfully file a report', async () => {
      const result = await report(mockBody, mockAuth, mockReq)

      expect(result.success).toBeTruthy()
      expect(result.result).toStrictEqual({})
      expect(supabaseUtils.insert).toHaveBeenCalledWith(
        mockTx,
        'reports',
        expect.objectContaining({user_id: '321', content_id: 'mockContentId'}),
      )
      // No conversation: nothing is checked or copied.
      expect(mockPg.one).not.toHaveBeenCalled()
      expect(mockTx.none).not.toHaveBeenCalled()

      mockPg.oneOrNone.mockResolvedValueOnce(mockReporter).mockResolvedValueOnce(mockReported)
      ;(sendDiscordMessage as jest.Mock).mockResolvedValue(null)

      await result.continue()

      expect(mockPg.oneOrNone).toBeCalledTimes(2)
      expect(mockPg.oneOrNone).toHaveBeenNthCalledWith(
        1,
        sqlMatch('select * from users where id = $1'),
        [mockAuth.uid],
      )
      expect(mockPg.oneOrNone).toHaveBeenNthCalledWith(
        2,
        sqlMatch('select * from users where id = $1'),
        [mockBody.contentOwnerId],
      )
      expect(sendDiscordMessage).toBeCalledTimes(1)
      expect(sendDiscordMessage).toBeCalledWith(
        expect.stringContaining('**New Report**'),
        'reports',
      )
      expect(sendDiscordMessage).toBeCalledWith(
        expect.stringContaining(`**Description:** ${mockBody.description}`),
        'reports',
      )
      expect(sendDiscordMessage).toBeCalledWith(
        expect.stringContaining('**Conversation:** not attached'),
        'reports',
      )
    })

    it('checks the hold rule before responding, and says on Discord when it placed a hold', async () => {
      jest.mocked(holdIfReportedEnough).mockResolvedValue({reporters: 2})

      const result = await report(mockBody, mockAuth, mockReq)

      // Before the continuation runs: the production API gets almost no CPU after the response.
      expect(holdIfReportedEnough).toHaveBeenCalledWith(mockPg, mockBody.contentOwnerId)
      expect(sendDiscordMessage).not.toHaveBeenCalled()

      mockPg.oneOrNone.mockResolvedValueOnce(mockReporter).mockResolvedValueOnce(mockReported)
      await result.continue()
      const posted = (sendDiscordMessage as jest.Mock).mock.calls[0][0] as string
      expect(posted).toContain('Automatic hold:')
      expect(posted).toContain('2 members whose report counts')
    })

    it('says nothing of a hold on Discord when none was placed', async () => {
      const result = await report(mockBody, mockAuth, mockReq)
      mockPg.oneOrNone.mockResolvedValueOnce(mockReporter).mockResolvedValueOnce(mockReported)
      await result.continue()
      expect((sendDiscordMessage as jest.Mock).mock.calls[0][0]).not.toContain('Automatic hold')
    })

    it('copies an attached 1:1 conversation in the same transaction, before responding', async () => {
      mockPg.one.mockResolvedValue(reportable)
      mockTx.one.mockResolvedValue({count: 7})

      const result = await report({...mockBody, channelId: 42, messageId: 9}, mockAuth, mockReq)

      expect(mockPg.tx).toHaveBeenCalledTimes(1)
      expect(supabaseUtils.insert).toHaveBeenCalledWith(mockTx, 'reports', expect.anything())
      expect(mockTx.none).toHaveBeenCalledWith(
        expect.stringContaining('insert into report_conversations'),
        expect.objectContaining({
          reportId: 'mockContentId',
          channelId: 42,
          reporterId: '321',
          reportedId: 'mockContentOwnerId',
          anchorMessageId: 9,
        }),
      )
      // One `insert ... select` from the channel, still encrypted, without system notices.
      const copySql = mockTx.one.mock.calls[0][0]
      expect(copySql).toContain('insert into report_conversation_messages')
      expect(copySql).toContain('m.ciphertext, m.iv')
      expect(copySql).toContain("m.visibility <> 'system_status'")
      expect(mockTx.one.mock.calls[0][1]).toEqual({reportId: 'mockContentId', channelId: 42})
      expect(mockTx.none).toHaveBeenLastCalledWith(expect.stringContaining('set message_count'), {
        reportId: 'mockContentId',
        count: 7,
      })

      mockPg.oneOrNone.mockResolvedValueOnce(mockReporter).mockResolvedValueOnce(mockReported)
      await result.continue()
      const posted = (sendDiscordMessage as jest.Mock).mock.calls[0][0] as string
      expect(posted).toContain('**Conversation:** attached, 7 messages, one marked by the reporter')
      expect(posted).toContain('/admin/reports')
    })
  })

  describe('when a conversation cannot be attached', () => {
    const attach = {...mockBody, channelId: 42}

    it('refuses a message without its conversation', async () => {
      await expect(report({...mockBody, messageId: 9}, mockAuth, mockReq)).rejects.toMatchObject({
        code: 400,
      })
      expect(mockPg.tx).not.toHaveBeenCalled()
    })

    it('refuses a reporter who is not in the channel', async () => {
      mockPg.one.mockResolvedValue({...reportable, reporter_in: false})
      await expect(report(attach, mockAuth, mockReq)).rejects.toMatchObject({code: 403})
      expect(mockPg.tx).not.toHaveBeenCalled()
    })

    it('refuses when the reported person is not in the channel', async () => {
      mockPg.one.mockResolvedValue({...reportable, reported_in: false})
      await expect(report(attach, mockAuth, mockReq)).rejects.toMatchObject({code: 400})
      expect(mockPg.tx).not.toHaveBeenCalled()
    })

    it('refuses a group conversation', async () => {
      mockPg.one.mockResolvedValue({...reportable, member_count: 3})
      await expect(report(attach, mockAuth, mockReq)).rejects.toMatchObject({code: 400})
      expect(mockPg.tx).not.toHaveBeenCalled()
    })

    it('refuses a message from another channel', async () => {
      mockPg.one.mockResolvedValue({...reportable, message_in: false})
      await expect(report({...attach, messageId: 9}, mockAuth, mockReq)).rejects.toMatchObject({
        code: 400,
      })
      expect(mockPg.tx).not.toHaveBeenCalled()
    })

    it('checks membership in any status, so a closed conversation can be attached', async () => {
      mockPg.one.mockResolvedValue(reportable)
      mockTx.one.mockResolvedValue({count: 1})
      await report(attach, mockAuth, mockReq)
      const checkSql = mockPg.one.mock.calls[0][0] as string
      expect(checkSql).not.toContain('status')
    })
  })

  describe('when an error occurs', () => {
    it('should throw if failed to create the report', async () => {
      ;(supabaseUtils.insert as jest.Mock).mockRejectedValue(new Error('duplicate key'))

      await expect(report(mockBody, mockAuth, mockReq)).rejects.toThrow(
        'Failed to create report: duplicate key',
      )
    })

    it('should log if unable to get information about the user', async () => {
      const result = await report(mockBody, mockAuth, mockReq)

      mockPg.oneOrNone.mockRejectedValueOnce(new Error('db down'))
      const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})

      await result.continue()

      expect(errorSpy).toBeCalledWith(
        expect.stringContaining('Failed to get user for report'),
        expect.objectContaining({name: 'Error'}),
      )
      expect(sendDiscordMessage).not.toHaveBeenCalled()
    })

    it('should log if unable to get information about the user being reported', async () => {
      const result = await report(mockBody, mockAuth, mockReq)

      mockPg.oneOrNone
        .mockResolvedValueOnce(mockReporter)
        .mockRejectedValueOnce(new Error('db down'))
      const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})

      await result.continue()

      expect(errorSpy).toBeCalledWith(
        expect.stringContaining('Failed to get reported user for report'),
        expect.objectContaining({name: 'Error'}),
      )
    })

    it('should log if failed to send discord report', async () => {
      const result = await report(mockBody, mockAuth, mockReq)

      mockPg.oneOrNone.mockResolvedValueOnce(mockReporter).mockResolvedValueOnce(mockReported)
      ;(sendDiscordMessage as jest.Mock).mockRejectedValue(new Error('Discord error'))
      const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})

      await result.continue()

      expect(errorSpy).toBeCalledWith(
        expect.stringContaining('Failed to send discord reports'),
        expect.any(Error),
      )
    })
  })
})
