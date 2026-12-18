jest.mock('shared/supabase/init')
jest.mock('shared/supabase/users')
jest.mock('shared/supabase/utils')
jest.mock('shared/websockets/helpers')

import * as blockUserModule from 'api/block-user'
import {AuthedUser} from 'api/helpers/endpoint'
import * as supabaseInit from 'shared/supabase/init'
import * as supabaseUsers from 'shared/supabase/users'
import * as supabaseUtils from 'shared/supabase/utils'
import * as websocketHelpers from 'shared/websockets/helpers'

const mockTxNone = jest.fn()

describe('blockUser', () => {
  let mockPg: any

  beforeEach(() => {
    jest.resetAllMocks()
    mockPg = {
      tx: jest.fn(async (cb) => {
        // `none` is the delete that ends any profile approval between the two members.
        const mockTx = {none: mockTxNone}
        await cb(mockTx)
      }),
    }
    ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(mockPg)
  })
  afterEach(() => {
    jest.restoreAllMocks()
  })

  describe('when given valid input', () => {
    it('block the user successfully', async () => {
      const mockParams = {id: '123'}
      const mockAuth = {uid: '321'} as AuthedUser
      const mockReq = {} as any

      await blockUserModule.blockUser(mockParams, mockAuth, mockReq)

      expect(mockPg.tx).toHaveBeenCalledTimes(1)
      expect(mockTxNone).toHaveBeenCalledWith(
        expect.stringContaining('delete from profile_access'),
        [mockAuth.uid, mockParams.id],
      )
      expect(supabaseUsers.updatePrivateUser).toBeCalledTimes(2)
      expect(supabaseUsers.updatePrivateUser).toHaveBeenNthCalledWith(
        1,
        expect.any(Object),
        mockAuth.uid,
        {blockedByUserIds: supabaseUtils.FieldVal.arrayConcat(mockParams.id)},
      )
      expect(supabaseUsers.updatePrivateUser).toHaveBeenNthCalledWith(
        2,
        expect.any(Object),
        mockParams.id,
        {blockedByUserIds: supabaseUtils.FieldVal.arrayConcat(mockAuth.uid)},
      )
    })

    it('tells both members to read their record again, once the block is committed', async () => {
      const broadcast = websocketHelpers.broadcastUpdatedPrivateUser as jest.Mock
      let sentBeforeCommit = -1
      mockPg.tx.mockImplementation(async (cb: any) => {
        await cb({none: mockTxNone})
        sentBeforeCommit = broadcast.mock.calls.length
      })

      await blockUserModule.blockUser({id: '123'}, {uid: '321'} as AuthedUser, {} as any)

      expect(sentBeforeCommit).toBe(0)
      expect(broadcast.mock.calls).toEqual([['321'], ['123']])
    })
  })
  describe('when an error occurs', () => {
    it('throw an error if the user tries to block themselves', async () => {
      const mockParams = {id: '123'}
      const mockAuth = {uid: '123'} as AuthedUser
      const mockReq = {} as any

      expect(blockUserModule.blockUser(mockParams, mockAuth, mockReq)).rejects.toThrowError(
        'You cannot block yourself',
      )
    })
  })
})

describe('unblockUser', () => {
  let mockPg: any

  beforeEach(() => {
    jest.resetAllMocks()
    mockPg = {
      tx: jest.fn(async (cb) => {
        // `none` is the delete that ends any profile approval between the two members.
        const mockTx = {none: mockTxNone}
        await cb(mockTx)
      }),
    }
    ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(mockPg)
  })
  afterEach(() => {
    jest.restoreAllMocks()
  })

  describe('when given valid input', () => {
    it('should block the user successfully', async () => {
      const mockParams = {id: '123'}
      const mockAuth = {uid: '321'} as AuthedUser
      const mockReq = {} as any

      await blockUserModule.unblockUser(mockParams, mockAuth, mockReq)

      expect(mockPg.tx).toHaveBeenCalledTimes(1)
      // Unblocking gives nothing back: the approvals a block deleted stay deleted.
      expect(mockTxNone).not.toHaveBeenCalled()
      expect(supabaseUsers.updatePrivateUser).toBeCalledTimes(2)
      expect(supabaseUsers.updatePrivateUser).toHaveBeenNthCalledWith(
        1,
        expect.any(Object),
        mockAuth.uid,
        {blockedByUserIds: supabaseUtils.FieldVal.arrayConcat(mockParams.id)},
      )
      expect(supabaseUsers.updatePrivateUser).toHaveBeenNthCalledWith(
        2,
        expect.any(Object),
        mockParams.id,
        {blockedByUserIds: supabaseUtils.FieldVal.arrayConcat(mockAuth.uid)},
      )
    })

    it('tells both members to read their record again, once the block is committed', async () => {
      const broadcast = websocketHelpers.broadcastUpdatedPrivateUser as jest.Mock
      let sentBeforeCommit = -1
      mockPg.tx.mockImplementation(async (cb: any) => {
        await cb({none: mockTxNone})
        sentBeforeCommit = broadcast.mock.calls.length
      })

      await blockUserModule.unblockUser({id: '123'}, {uid: '321'} as AuthedUser, {} as any)

      expect(sentBeforeCommit).toBe(0)
      expect(broadcast.mock.calls).toEqual([['321'], ['123']])
    })
  })
})
