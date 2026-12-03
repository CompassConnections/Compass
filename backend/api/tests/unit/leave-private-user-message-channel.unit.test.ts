jest.mock('shared/supabase/init')
jest.mock('shared/utils')
jest.mock('api/helpers/private-messages')
jest.mock('api/helpers/closed-conversation')

import * as closed from 'api/helpers/closed-conversation'
import {AuthedUser} from 'api/helpers/endpoint'
import * as messageHelpers from 'api/helpers/private-messages'
import {leavePrivateUserMessageChannel} from 'api/leave-private-user-message-channel'
import {sqlMatch} from 'common/test-utils'
import * as supabaseInit from 'shared/supabase/init'
import * as sharedUtils from 'shared/utils'

const state = (overrides: Partial<closed.ChannelCloseState>): closed.ChannelCloseState => ({
  memberCount: 2,
  isOneOnOne: true,
  myStatus: 'joined',
  closedByMe: false,
  closedByOther: false,
  otherName: 'Other',
  otherIds: ['other'],
  ...overrides,
})

describe('leavePrivateUserMessageChannel', () => {
  let mockPg = {} as any
  const mockAuth = {uid: '321'} as AuthedUser
  const mockProps = {channelId: 123}
  const mockReq = {} as any
  const mockUser = {name: 'mockName'}

  beforeEach(() => {
    jest.resetAllMocks()
    mockPg = {
      oneOrNone: jest.fn(),
      none: jest.fn(),
    }
    ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(mockPg)
    ;(sharedUtils.getUser as jest.Mock).mockResolvedValue(mockUser)
  })
  afterEach(() => {
    jest.restoreAllMocks()
  })

  describe('when given valid input', () => {
    it('closes a 1:1 conversation and tells both members at once', async () => {
      const mockLeaveChatContent = 'mockLeaveChatContentValue'
      ;(closed.getChannelCloseState as jest.Mock).mockResolvedValue(state({}))
      ;(messageHelpers.leaveChatContent as jest.Mock).mockReturnValue(mockLeaveChatContent)

      const results = await leavePrivateUserMessageChannel(mockProps, mockAuth, mockReq)

      expect(results.status).toBe('success')
      expect(results.channelId).toBe(mockProps.channelId)
      expect(sharedUtils.getUser).toBeCalledWith(mockAuth.uid)
      expect(closed.getChannelCloseState).toBeCalledWith(mockPg, mockProps.channelId, mockAuth.uid)
      expect(mockPg.none).toBeCalledTimes(1)
      expect(mockPg.none).toBeCalledWith(sqlMatch('update private_user_message_channel_members'), [
        mockProps.channelId,
        mockAuth.uid,
      ])
      expect(mockPg.none.mock.calls[0][0]).toContain(`set status = 'left'`)
      expect(messageHelpers.leaveChatContent).toBeCalledWith(mockUser.name)
      expect(messageHelpers.insertPrivateMessage).toBeCalledWith(
        mockLeaveChatContent,
        mockProps.channelId,
        mockAuth.uid,
        'system_status',
        expect.any(Object),
      )
      expect(closed.broadcastToAllMembers).toBeCalledWith(mockPg, mockProps.channelId)
    })

    it('leaves a group as it always did, with no new broadcast', async () => {
      ;(closed.getChannelCloseState as jest.Mock).mockResolvedValue(
        state({memberCount: 3, isOneOnOne: false, otherIds: ['a', 'b']}),
      )

      await leavePrivateUserMessageChannel(mockProps, mockAuth, mockReq)

      expect(mockPg.none).toBeCalledTimes(1)
      expect(messageHelpers.insertPrivateMessage).toBeCalledTimes(1)
      expect(closed.broadcastToAllMembers).not.toBeCalled()
    })

    it('is idempotent: closing again changes nothing and tells nobody', async () => {
      ;(closed.getChannelCloseState as jest.Mock).mockResolvedValue(
        state({myStatus: 'left', closedByMe: true}),
      )

      const results = await leavePrivateUserMessageChannel(mockProps, mockAuth, mockReq)

      expect(results.status).toBe('success')
      expect(mockPg.none).not.toBeCalled()
      expect(messageHelpers.insertPrivateMessage).not.toBeCalled()
      expect(closed.broadcastToAllMembers).not.toBeCalled()
    })
  })

  describe('when an error occurs', () => {
    it('should throw if the account was not found', async () => {
      ;(sharedUtils.getUser as jest.Mock).mockResolvedValue(false)

      await expect(leavePrivateUserMessageChannel(mockProps, mockAuth, mockReq)).rejects.toThrow(
        'Your account was not found',
      )
    })

    it('should throw if you are not a member', async () => {
      ;(closed.getChannelCloseState as jest.Mock).mockResolvedValue(state({myStatus: null}))

      await expect(leavePrivateUserMessageChannel(mockProps, mockAuth, mockReq)).rejects.toThrow(
        'You are not authorized to post to this channel',
      )
      expect(mockPg.none).not.toBeCalled()
    })
  })
})
