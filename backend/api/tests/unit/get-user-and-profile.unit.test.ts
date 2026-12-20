// Spaces (docs/spaces.md) are covered against real Postgres in tests/integration/spaces.integration.test.ts.
// Plain functions, not `jest.fn`, so the suite's mock reset leaves them alone. Nobody is in a space, so who finds and writes to whom is as it was before spaces existed.
// Nobody in these tests asks for first messages from verified photos only
// (docs/photo-verification.md §5.2); the rule has its own integration test.
jest.mock('shared/photo-verification/senders', () => ({
  verifiedPhotoSendersOnlyAmong: async () => [],
}))
jest.mock('shared/spaces', () => ({
  canReachUsers: async () => true,
  verifiedSendersOnlyAmong: async () => [],
  getProfileSpaces: async () => ({}),
  getSpaceMemberships: async () => [],
  findableBySql: () => 'true',
  inSpaceSql: () => 'true',
  openToEveryoneSql: () => 'true',
  removeSpaceMember: async () => true,
}))
import {getUserAndProfile} from 'api/get-user-and-profile'
import * as blocks from 'api/helpers/blocks'
import * as supabaseInit from 'shared/supabase/init'

jest.mock('shared/supabase/init')
jest.mock('api/helpers/blocks')
jest.mock('common/supabase/users')

describe('getUserAndProfile', () => {
  let mockPg: any

  beforeEach(() => {
    jest.resetAllMocks()
    mockPg = {
      oneOrNone: jest.fn(),
      any: jest.fn(),
    }
    ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(mockPg)
  })

  describe('getUserAndProfile', () => {
    it('should match the username exactly, so _ is not a wildcard', async () => {
      mockPg.oneOrNone.mockResolvedValueOnce(null)

      await getUserAndProfile('john_doe')

      const [sql, params] = mockPg.oneOrNone.mock.calls[0]
      expect(sql).toContain('lower(username) = lower($1)')
      expect(sql).not.toMatch(/ilike/i)
      expect(params).toEqual(['john_doe'])
    })

    it('should return user and profile when both exist', async () => {
      const mockUser = {
        id: 'mock-user-id',
        username: 'mockuser',
        name: 'Mock User',
        data: {},
        created_time: '2023-01-01T00:00:00Z',
      }

      const mockProfile = {
        id: 'mock-profile-id',
        user_id: 'mock-user-id',
        // A public profile with no per-field exception: everything comes back, to anyone.
        visibility: 'public',
        bio: 'Mock bio',
        city: 'Mock city',
      }

      const mockInterests = [
        {id: '1', name: 'Chess'},
        {id: '2', name: 'Hiking'},
      ]
      const mockCauses = [{id: '3', name: 'Climate'}]
      const mockWork = [
        {id: '4', name: 'Teaching'},
        {id: '5', name: 'Research'},
      ]

      mockPg.oneOrNone.mockResolvedValueOnce(mockUser).mockResolvedValueOnce(mockProfile)

      mockPg.any
        .mockResolvedValueOnce(mockInterests)
        .mockResolvedValueOnce(mockCauses)
        .mockResolvedValueOnce(mockWork)

      const result = await getUserAndProfile('mockuser')

      expect(result).toEqual({
        user: mockUser,
        profile: {
          ...mockProfile,
          interests: mockInterests.map((e) => e.id),
          causes: mockCauses.map((e) => e.id),
          work: mockWork.map((e) => e.id),
          // The labels ride along with the ids, index for index. The browser only holds the
          // most-used slice of each taxonomy now, so a tag whose id it cannot name is dropped —
          // which is every option a member has just created.
          interests_names: mockInterests.map((e) => e.name),
          causes_names: mockCauses.map((e) => e.name),
          work_names: mockWork.map((e) => e.name),
          // Anyone can ask this endpoint for anyone's profile, so the date behind the age is blanked
          // out here — only `age`, which the database derives from it, ever reaches a reader.
          birth_date: null,
        },
      })

      expect(mockPg.oneOrNone).toHaveBeenCalledTimes(2)
      expect(mockPg.any).toHaveBeenCalledTimes(3)
    })

    it('redacts a members-only profile for a signed-out reader', async () => {
      const mockUser = {
        id: 'mock-user-id',
        username: 'mockuser',
        name: 'Mock User',
        avatarUrl: 'https://example.com/face.jpg',
      }

      const mockProfile = {
        id: 'mock-profile-id',
        user_id: 'mock-user-id',
        visibility: 'member',
        disabled: false,
        bio: 'Mock bio',
        city: 'Mock city',
        pinned_url: 'https://example.com/photo.jpg',
        birth_date: '1990-01-01',
      }

      mockPg.oneOrNone.mockResolvedValueOnce(mockUser).mockResolvedValueOnce(mockProfile)

      const result = await getUserAndProfile('mockuser')

      // The display name and nothing else: no bio, no city, no photo, not even the profile id the
      // option tables join on.
      expect(result).toEqual({
        user: {...mockUser, avatarUrl: ''},
        profile: {user_id: 'mock-user-id', visibility: 'member', disabled: false},
      })
      // The option tables are never even read for a reader who may not see them.
      expect(mockPg.any).not.toHaveBeenCalled()
    })

    it('returns a members-only profile in full to a signed-in member', async () => {
      const mockUser = {id: 'mock-user-id', username: 'mockuser', name: 'Mock User'}
      const mockProfile = {
        id: 'mock-profile-id',
        user_id: 'mock-user-id',
        visibility: 'member',
        bio: 'Mock bio',
        birth_date: '1990-01-01',
      }

      mockPg.oneOrNone.mockResolvedValueOnce(mockUser).mockResolvedValueOnce(mockProfile)
      mockPg.any.mockResolvedValue([])

      const result = await getUserAndProfile('mockuser', 'some-other-member')

      expect(result?.profile).toMatchObject({bio: 'Mock bio'})
      // Everyone but the owner still reads the age, never the date behind it.
      expect(result?.profile?.birth_date).toBeNull()
    })

    it('returns birth_date only to the owner', async () => {
      const mockUser = {id: 'mock-user-id', username: 'mockuser', name: 'Mock User'}
      const mockProfile = {
        id: 'mock-profile-id',
        user_id: 'mock-user-id',
        visibility: 'member',
        birth_date: '1990-01-01',
      }

      mockPg.oneOrNone.mockResolvedValueOnce(mockUser).mockResolvedValueOnce(mockProfile)
      mockPg.any.mockResolvedValue([])

      const result = await getUserAndProfile('mockuser', 'mock-user-id')

      expect(result?.profile?.birth_date).toBe('1990-01-01')
    })

    it('redacts a profile when a block stands between it and the viewer', async () => {
      const mockUser = {id: 'mock-user-id', username: 'mockuser', name: 'Mock User'}
      const mockProfile = {id: 'mock-profile-id', user_id: 'mock-user-id', bio: 'Mock bio'}

      mockPg.oneOrNone.mockResolvedValueOnce(mockUser).mockResolvedValueOnce(mockProfile)
      ;(blocks.isBlockedBetween as jest.Mock).mockResolvedValue(true)

      const result = await getUserAndProfile('mockuser', 'blocked-member')

      expect(blocks.isBlockedBetween).toBeCalledWith('blocked-member', ['mock-user-id'])
      expect(result?.profile).not.toHaveProperty('bio')
      expect(mockPg.any).not.toBeCalled()
    })

    it('redacts a disabled profile for everyone but its owner', async () => {
      const mockUser = {id: 'mock-user-id', username: 'mockuser', name: 'Mock User'}
      const mockProfile = {
        id: 'mock-profile-id',
        user_id: 'mock-user-id',
        disabled: true,
        bio: 'Mock bio',
      }

      mockPg.oneOrNone.mockResolvedValueOnce(mockUser).mockResolvedValueOnce(mockProfile)
      const asVisitor = await getUserAndProfile('mockuser', 'some-other-member')
      expect(asVisitor?.profile).toMatchObject({disabled: true})
      expect(asVisitor?.profile).not.toHaveProperty('bio')

      mockPg.oneOrNone.mockResolvedValueOnce(mockUser).mockResolvedValueOnce(mockProfile)
      mockPg.any.mockResolvedValue([])
      const asOwner = await getUserAndProfile('mockuser', 'mock-user-id')
      expect(asOwner?.profile).toMatchObject({bio: 'Mock bio'})
    })

    // docs/demo-account.md: the store reviewers' account is closed to members whatever its pause
    // switch says, and is answered for as a paused profile.
    it('redacts a demo account as a paused profile for everyone but its owner', async () => {
      const mockUser = {id: 'mock-user-id', username: 'mockuser', name: 'Mock User', isDemo: true}
      const mockProfile = {
        id: 'mock-profile-id',
        user_id: 'mock-user-id',
        visibility: 'public',
        disabled: false,
        bio: 'Mock bio',
      }

      mockPg.oneOrNone.mockResolvedValueOnce(mockUser).mockResolvedValueOnce(mockProfile)
      const asMember = await getUserAndProfile('mockuser', 'some-other-member')
      expect(asMember?.profile).toEqual({
        user_id: 'mock-user-id',
        visibility: 'public',
        disabled: true,
      })

      mockPg.oneOrNone.mockResolvedValueOnce(mockUser).mockResolvedValueOnce(mockProfile)
      const asVisitor = await getUserAndProfile('mockuser')
      expect(asVisitor?.profile).toMatchObject({disabled: true})
      expect(asVisitor?.profile).not.toHaveProperty('bio')
      expect(mockPg.any).not.toBeCalled()

      mockPg.oneOrNone.mockResolvedValueOnce(mockUser).mockResolvedValueOnce(mockProfile)
      mockPg.any.mockResolvedValue([])
      const asOwner = await getUserAndProfile('mockuser', 'mock-user-id')
      expect(asOwner?.profile).toMatchObject({bio: 'Mock bio', disabled: false})
    })

    it('should return null when user does not exist', async () => {
      mockPg.oneOrNone.mockResolvedValueOnce(null)

      const result = await getUserAndProfile('nonexistent')

      expect(result).toBeNull()
    })

    it('should return user with null profile when profile does not exist', async () => {
      const mockUser = {
        id: 'mock-user-id',
        username: 'mockuser',
        name: 'Mock User',
        data: {},
        created_time: '2023-01-01T00:00:00Z',
      }

      mockPg.oneOrNone.mockResolvedValueOnce(mockUser).mockResolvedValueOnce(null)

      mockPg.any.mockResolvedValue([])

      const result = await getUserAndProfile('mockuser')

      expect(result).toEqual({
        user: mockUser,
        profile: null,
      })
    })
  })
})
