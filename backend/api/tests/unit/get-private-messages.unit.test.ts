import {getChannelMemberships} from 'api/get-channel-memberships'
import {getLastSeenChannelTime, setChannelLastSeenTime} from 'api/get-channel-seen-time'
import * as getPrivateMessages from 'api/get-private-messages'
import {AuthedUser} from 'api/helpers/endpoint'
import {sqlMatch} from 'common/test-utils'
import {tryCatch} from 'common/util/try-catch'
import * as supabaseInit from 'shared/supabase/init'

jest.mock('shared/supabase/init')
jest.mock('common/util/try-catch')
jest.mock('shared/supabase/messages')

describe('getChannelMemberships', () => {
  let mockPg = {} as any
  beforeEach(() => {
    jest.resetAllMocks()
    mockPg = {
      map: jest.fn(),
    }
    ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(mockPg)
  })
  afterEach(() => {
    jest.restoreAllMocks()
  })

  describe('when given valid input', () => {
    it('should return channel memberships', async () => {
      const mockProps = {
        limit: 10,
        channelId: 1,
        createdTime: 'mockCreatedTime',
        lastUpdatedTime: 'mockLastUpdatedTime',
      }
      const mockAuth = {uid: '321'} as AuthedUser
      const mockReq = {} as any
      const mockChannels = [
        {
          channel_id: 123,
          notify_after_time: 'mockNotifyAfterTime',
          created_time: 'mockCreatedTime',
          last_updated_time: 'mockLastUpdatedTime',
        },
      ]
      const mockMembers = [
        {
          channel_id: 1234,
          user_id: 'mockUserId',
        },
      ]
      ;(mockPg.map as jest.Mock)
        .mockResolvedValueOnce(mockChannels)
        .mockResolvedValueOnce(mockMembers)

      const results: any = await getChannelMemberships(mockProps, mockAuth, mockReq)

      expect(results.channels).toBe(mockChannels)
      expect(Object.keys(results.memberIdsByChannelId)[0]).toBe(String(mockMembers[0].channel_id))
      expect(Object.values(results.memberIdsByChannelId)[0]).toContain(mockMembers[0].user_id)

      expect(mockPg.map).toBeCalledTimes(2)
      expect(mockPg.map).toHaveBeenNthCalledWith(
        1,
        sqlMatch('select channel_id, notify_after_time, pumcm.created_time, last_updated_time'),
        [mockAuth.uid, mockProps.channelId, mockProps.limit],
        expect.any(Function),
      )
      expect(mockPg.map).toHaveBeenNthCalledWith(
        2,
        sqlMatch('select channel_id, user_id'),
        [mockAuth.uid, [mockChannels[0].channel_id]],
        expect.any(Function),
      )
    })

    it('should return channel memberships if there is no channelId', async () => {
      const mockProps = {
        limit: 10,
        createdTime: 'mockCreatedTime',
        lastUpdatedTime: 'mockLastUpdatedTime',
      }
      const mockAuth = {uid: '321'} as AuthedUser
      const mockReq = {} as any
      const mockChannels = [
        {
          channel_id: 123,
          notify_after_time: 'mockNotifyAfterTime',
          created_time: 'mockCreatedTime',
          last_updated_time: 'mockLastUpdatedTime',
        },
      ]
      const mockMembers = [
        {
          channel_id: 1234,
          user_id: 'mockUserId',
        },
      ]
      ;(mockPg.map as jest.Mock)
        .mockResolvedValueOnce(mockChannels)
        .mockResolvedValueOnce(mockMembers)

      const results: any = await getChannelMemberships(mockProps, mockAuth, mockReq)

      expect(results.channels).toBe(mockChannels)
      expect(Object.keys(results.memberIdsByChannelId)[0]).toBe(String(mockMembers[0].channel_id))
      expect(Object.values(results.memberIdsByChannelId)[0]).toContain(mockMembers[0].user_id)

      expect(mockPg.map).toBeCalledTimes(2)
      expect(mockPg.map).toHaveBeenNthCalledWith(
        1,
        sqlMatch(
          'with latest_channels as (select distinct on (pumc.id) pumc.id                as channel_id',
        ),
        [mockAuth.uid, mockProps.createdTime, mockProps.limit, mockProps.lastUpdatedTime, false],
        expect.any(Function),
      )
      // Without `includeClosed`, as an old build asks, a channel the caller left is never listed.
      expect(mockPg.map.mock.calls[0][0]).toContain(`not status = 'left'`)
      expect(mockPg.map).toHaveBeenNthCalledWith(
        2,
        sqlMatch('select channel_id, user_id'),
        [mockAuth.uid, [mockChannels[0].channel_id]],
        expect.any(Function),
      )
    })

    // Closed conversations (docs/closed-conversations.md): the new inbox asks for the 1:1
    // conversations the caller closed too; the old one does not, and keeps the list it had.
    it('lists the 1:1 conversations the caller closed only when asked', async () => {
      const mockAuth = {uid: '321'} as AuthedUser
      ;(mockPg.map as jest.Mock).mockResolvedValue([])

      await getChannelMemberships({limit: 10, includeClosed: true}, mockAuth, {} as any)
      expect(mockPg.map.mock.calls[0][1]).toEqual([mockAuth.uid, null, 10, null, true])
      expect(mockPg.map.mock.calls[0][0]).toEqual(
        sqlMatch('$5 and (select count(*) from private_user_message_channel_members m'),
      )

      await getChannelMemberships({limit: 10}, mockAuth, {} as any)
      expect(mockPg.map.mock.calls[1][1]).toEqual([mockAuth.uid, null, 10, null, false])
    })

    it('sends the caller’s own status, and the decline facts for one channel', async () => {
      const mockAuth = {uid: '321'} as AuthedUser
      const row = {
        channel_id: 5,
        notify_after_time: 'n',
        created_time: 'c',
        last_updated_time: 'u',
        status: 'left',
        opener_review_passed: true,
        short_no_welcome: null,
        first_message_user_id: 'other',
        has_written: false,
        closed_after_exchange: false,
      }
      ;(mockPg.map as jest.Mock)
        .mockImplementationOnce((_sql: string, _params: unknown, fn: (r: any) => any) => [fn(row)])
        .mockResolvedValueOnce([])

      const results: any = await getChannelMemberships(
        {limit: 1, channelId: 5, includeClosed: true},
        mockAuth,
        {} as any,
      )
      expect(results.channels).toEqual([row])
      expect(mockPg.map.mock.calls[0][0]).toEqual(sqlMatch("m.kind is distinct from 'decline'"))
    })

    it('should separate members who left the chat from active ones', async () => {
      const mockProps = {limit: 10, channelId: 1}
      const mockAuth = {uid: '321'} as AuthedUser
      const mockReq = {} as any
      const mockChannels = [
        {
          channel_id: 123,
          notify_after_time: 'mockNotifyAfterTime',
          created_time: 'mockCreatedTime',
          last_updated_time: 'mockLastUpdatedTime',
        },
      ]
      const mockMembers = [
        {channel_id: 123, user_id: 'stillHere', status: 'proposed'},
        {channel_id: 123, user_id: 'leftUser', status: 'left'},
      ]
      ;(mockPg.map as jest.Mock)
        .mockResolvedValueOnce(mockChannels)
        .mockResolvedValueOnce(mockMembers)

      const results: any = await getChannelMemberships(mockProps, mockAuth, mockReq)

      expect(results.memberIdsByChannelId).toStrictEqual({123: ['stillHere']})
      expect(results.leftMemberIdsByChannelId).toStrictEqual({123: ['leftUser']})
    })

    it('should return nothing if there are no channels', async () => {
      const mockProps = {
        limit: 10,
        channelId: 1,
        createdTime: 'mockCreatedTime',
        lastUpdatedTime: 'mockLastUpdatedTime',
      }
      const mockAuth = {uid: '321'} as AuthedUser
      const mockReq = {} as any

      ;(mockPg.map as jest.Mock).mockResolvedValueOnce(null)

      const results: any = await getChannelMemberships(mockProps, mockAuth, mockReq)

      console.log(results)

      expect(results).toStrictEqual({
        channels: [],
        memberIdsByChannelId: {},
        leftMemberIdsByChannelId: {},
      })

      expect(mockPg.map).toBeCalledTimes(1)
      expect(mockPg.map).toHaveBeenNthCalledWith(
        1,
        sqlMatch('select channel_id, notify_after_time, pumcm.created_time, last_updated_time'),
        [mockAuth.uid, mockProps.channelId, mockProps.limit],
        expect.any(Function),
      )
    })
  })
})

describe('getChannelMessagesEndpoint', () => {
  let mockPg = {} as any
  beforeEach(() => {
    jest.resetAllMocks()
    mockPg = {
      map: jest.fn(),
    }
    ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(mockPg)
  })
  afterEach(() => {
    jest.restoreAllMocks()
  })

  describe('when given valid input', () => {
    it('should return the channel messages endpoint', async () => {
      const mockProps = {
        limit: 10,
        channelId: 1,
        id: 123,
      }
      const mockAuth = {uid: '321'} as AuthedUser
      const mockReq = {} as any
      const mockData = ['mockResult'] as any

      ;(mockPg.map as jest.Mock).mockResolvedValue(null)
      ;(tryCatch as jest.Mock).mockResolvedValue({data: mockData, error: null})

      const result = await getPrivateMessages.getChannelMessagesEndpoint(
        mockProps,
        mockAuth,
        mockReq,
      )

      expect(result).toBe(mockData)
      expect(mockPg.map).toBeCalledTimes(1)
      expect(mockPg.map).toBeCalledWith(
        sqlMatch('select *, created_time as created_time_ts'),
        [mockProps.channelId, mockAuth.uid, mockProps.limit, mockProps.id],
        expect.any(Function),
      )
    })
  })

  describe('when an error occurs', () => {
    it('should throw if unable to get messages', async () => {
      const mockProps = {
        limit: 10,
        channelId: 1,
        id: 123,
      }
      const mockAuth = {uid: '321'} as AuthedUser
      const mockReq = {} as any
      const _mockData = ['mockResult'] as any

      ;(mockPg.map as jest.Mock).mockResolvedValue(null)
      ;(tryCatch as jest.Mock).mockResolvedValue({data: null, error: Error})

      expect(
        getPrivateMessages.getChannelMessagesEndpoint(mockProps, mockAuth, mockReq),
      ).rejects.toThrow('Error getting messages')
    })
  })
})

describe('getLastSeenChannelTime', () => {
  let mockPg = {} as any
  beforeEach(() => {
    jest.resetAllMocks()
    mockPg = {
      map: jest.fn(),
    }
    ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(mockPg)
  })
  afterEach(() => {
    jest.restoreAllMocks()
  })

  describe('when given valid input', () => {
    it('should return the last seen channel time', async () => {
      const mockProps = {
        channelIds: [1, 2, 3],
      }
      const mockAuth = {uid: '321'} as AuthedUser
      const mockReq = {} as any
      const mockUnseens = [[1, 'mockString']]

      ;(mockPg.map as jest.Mock).mockResolvedValue(mockUnseens)

      const result = await getLastSeenChannelTime(mockProps, mockAuth, mockReq)

      expect(result).toBe(mockUnseens)
      expect(mockPg.map).toBeCalledTimes(1)
      expect(mockPg.map).toBeCalledWith(
        sqlMatch('select distinct on (channel_id) channel_id, created_time'),
        [mockProps.channelIds, mockAuth.uid],
        expect.any(Function),
      )
    })
  })
})

describe('setChannelLastSeenTime', () => {
  let mockPg = {} as any
  beforeEach(() => {
    jest.resetAllMocks()
    mockPg = {
      none: jest.fn(),
    }
    ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(mockPg)
  })
  afterEach(() => {
    jest.restoreAllMocks()
  })

  describe('when given valid input', () => {
    it('should set channel last seen time', async () => {
      const mockProps = {
        channelId: 1,
      }
      const mockAuth = {uid: '321'} as AuthedUser
      const mockReq = {} as any

      ;(mockPg.none as jest.Mock).mockResolvedValue(null)

      await setChannelLastSeenTime(mockProps, mockAuth, mockReq)

      expect(mockPg.none).toBeCalledTimes(1)
      expect(mockPg.none).toBeCalledWith(
        sqlMatch('insert into private_user_seen_message_channels (user_id, channel_id)'),
        [mockAuth.uid, mockProps.channelId],
      )
    })
  })
})
