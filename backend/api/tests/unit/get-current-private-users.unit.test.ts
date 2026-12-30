import {getCurrentPrivateUser} from 'api/get-current-private-user'
import {AuthedUser} from 'api/helpers/endpoint'
import {sqlMatch} from 'common/test-utils'
import {tryCatch} from 'common/util/try-catch'
import * as blocks from 'shared/supabase/blocks'
import * as supabaseInit from 'shared/supabase/init'

jest.mock('shared/supabase/init')
jest.mock('shared/supabase/blocks')
jest.mock('common/util/try-catch')

describe('getCurrentPrivateUser', () => {
  let mockPg = {} as any
  beforeEach(() => {
    jest.resetAllMocks()
    mockPg = {
      oneOrNone: jest.fn(),
    }
    ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(mockPg)
  })
  afterEach(() => {
    jest.restoreAllMocks()
  })

  describe('when given valid input', () => {
    it('should get current private user', async () => {
      const mockAuth = {uid: '321'} as AuthedUser
      const mockProps = {} as any
      const mockReq = {} as any
      const mockData = {
        data: {mockData: 'mockDataValue'},
        id: 'mockId',
      }
      ;(mockPg.oneOrNone as jest.Mock).mockResolvedValue(null)
      ;(tryCatch as jest.Mock).mockResolvedValue({data: mockData, error: null})
      ;(blocks.getBlockLists as jest.Mock).mockResolvedValue({
        blockedUserIds: [],
        blockedByUserIds: [],
      })

      const result = await getCurrentPrivateUser(mockProps, mockAuth, mockReq)

      expect(result).toEqual({...mockData.data, blockedUserIds: [], blockedByUserIds: []})
      expect(mockPg.oneOrNone).toBeCalledWith(
        sqlMatch('select * from private_users where id = $1'),
        [mockAuth.uid],
      )
    })

    it('sends the two block lists from the table, not the copies stored in the record', async () => {
      const mockAuth = {uid: '321'} as AuthedUser
      const stored = {
        id: '321',
        data: {
          id: '321',
          locale: 'fr',
          // What an older release left in the record: a member blocked many times over, and one
          // whose account is gone.
          blockedUserIds: ['stale', 'stale', 'deleted'],
          blockedByUserIds: ['stale'],
        },
      }
      ;(tryCatch as jest.Mock).mockResolvedValue({data: stored, error: null})
      ;(blocks.getBlockLists as jest.Mock).mockResolvedValue({
        blockedUserIds: ['blockedByMe'],
        blockedByUserIds: ['blockedMe'],
      })

      const result = await getCurrentPrivateUser({} as any, mockAuth, {} as any)

      expect(blocks.getBlockLists).toBeCalledWith(mockPg, '321')
      expect(result).toEqual({
        id: '321',
        locale: 'fr',
        blockedUserIds: ['blockedByMe'],
        blockedByUserIds: ['blockedMe'],
      })
    })
  })

  describe('when an error occurs', () => {
    it('should throw if unable to get users private data', async () => {
      const mockAuth = {uid: '321'} as AuthedUser
      const mockProps = {} as any
      const mockReq = {} as any
      const mockData = {
        data: {mockData: 'mockDataValue'},
        id: 'mockId',
      }
      ;(mockPg.oneOrNone as jest.Mock).mockResolvedValue(null)
      ;(tryCatch as jest.Mock).mockResolvedValue({data: mockData, error: Error})

      await expect(getCurrentPrivateUser(mockProps, mockAuth, mockReq)).rejects.toThrow(
        'Error fetching private user data: ',
      )
    })

    it('should throw if unable to find user account', async () => {
      const mockAuth = {uid: '321'} as AuthedUser
      const mockProps = {} as any
      const mockReq = {} as any

      ;(mockPg.oneOrNone as jest.Mock).mockResolvedValue(null)
      ;(tryCatch as jest.Mock).mockResolvedValue({data: null, error: null})

      await expect(getCurrentPrivateUser(mockProps, mockAuth, mockReq)).rejects.toThrow(
        'Your account was not found',
      )
    })
  })
})
