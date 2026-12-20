jest.mock('shared/supabase/init')
jest.mock('shared/helpers/auth')
jest.mock('common/envs/constants')
jest.mock('shared/supabase/users')
jest.mock('shared/analytics')
jest.mock('shared/utils')
jest.mock('shared/moderation/banned-networks')
jest.mock('shared/moderation/banned-emails')

import {banUser} from 'api/ban-user'
import {AuthedUser} from 'api/helpers/endpoint'
import * as constants from 'common/envs/constants'
import * as sharedAnalytics from 'shared/analytics'
import {throwErrorIfNotMod} from 'shared/helpers/auth'
import * as bannedEmails from 'shared/moderation/banned-emails'
import * as bannedNetworks from 'shared/moderation/banned-networks'
import * as supabaseInit from 'shared/supabase/init'
import * as supabaseUsers from 'shared/supabase/users'
import * as sharedUtils from 'shared/utils'

describe('banUser', () => {
  const mockPg = {} as any

  beforeEach(() => {
    jest.resetAllMocks()
    ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(mockPg)
  })
  afterEach(() => {
    jest.restoreAllMocks()
  })

  describe('when given valid input', () => {
    it('should ban a user successfully', async () => {
      const mockUser = {
        userId: '123',
        unban: false,
      }
      const mockAuth = {uid: '321'} as AuthedUser
      const mockReq = {} as any

      ;(constants.isAdminId as jest.Mock).mockReturnValue(false)

      await banUser(mockUser, mockAuth, mockReq)

      expect(throwErrorIfNotMod).toBeCalledTimes(1)
      expect(throwErrorIfNotMod).toBeCalledWith(mockAuth.uid)
      expect(constants.isAdminId).toBeCalledTimes(1)
      expect(constants.isAdminId).toBeCalledWith(mockUser.userId)
      expect(sharedAnalytics.trackPublicEvent).toBeCalledTimes(1)
      expect(sharedAnalytics.trackPublicEvent).toBeCalledWith(mockAuth.uid, 'ban user', {
        userId: mockUser.userId,
        reason: 'under_review',
      })
      expect(supabaseUsers.updateUser).toBeCalledTimes(1)
      expect(supabaseUsers.updateUser).toBeCalledWith(mockUser.userId, {
        isBannedFromPosting: true,
        banReason: 'under_review',
      })
    })

    it('should unban a user successfully', async () => {
      const mockUser = {
        userId: '123',
        unban: true,
      }
      const mockAuth = {uid: '321'} as AuthedUser
      const mockReq = {} as any

      ;(constants.isAdminId as jest.Mock).mockReturnValue(false)

      await banUser(mockUser, mockAuth, mockReq)

      expect(throwErrorIfNotMod).toBeCalledWith(mockAuth.uid)
      expect(constants.isAdminId).toBeCalledWith(mockUser.userId)
      expect(sharedAnalytics.trackPublicEvent).toBeCalledWith(mockAuth.uid, 'ban user', {
        userId: mockUser.userId,
        reason: null,
      })
      expect(supabaseUsers.updateUser).toBeCalledWith(mockUser.userId, {
        isBannedFromPosting: false,
        banReason: null,
      })
      // What tripped the automatic hold is forgotten with it, or the next hold's notice would name it.
      // The time of the decision stays: reports from before it no longer count towards a new hold.
      expect(supabaseUsers.updatePrivateUser).toBeCalledWith(mockPg, mockUser.userId, {
        holdCause: null,
        holdPlacedBy: null,
        photoVerificationRequiredBy: null,
        holdReviewedTime: expect.any(Number),
      })
    })
  })
  describe('the banned-networks list', () => {
    const run = async (props: {userId: string; unban: boolean; reason?: any}) => {
      ;(constants.isAdminId as jest.Mock).mockReturnValue(false)
      await banUser(props, {uid: '321'} as AuthedUser, {} as any)
    }

    it('adds the account to the list on a confirmed-abuse ban', async () => {
      await run({userId: '123', unban: false, reason: 'confirmed_abuse'})
      expect(bannedNetworks.addBannedNetworksOf).toBeCalledWith(mockPg, '123')
      expect(bannedNetworks.removeBannedNetworksOf).not.toBeCalled()
    })

    it('keeps a provisional hold off the list', async () => {
      await run({userId: '123', unban: false, reason: 'under_review'})
      expect(bannedNetworks.addBannedNetworksOf).not.toBeCalled()
      expect(bannedNetworks.removeBannedNetworksOf).toBeCalledWith(mockPg, '123')
    })

    it('takes the account off the list on unban', async () => {
      await run({userId: '123', unban: true})
      expect(bannedNetworks.addBannedNetworksOf).not.toBeCalled()
      expect(bannedNetworks.removeBannedNetworksOf).toBeCalledWith(mockPg, '123')
    })
  })
  // An account that came back with the address of a deleted banned account starts under that ban
  // (shared/moderation/banned-emails.ts).
  describe('the banned address of an account that came back', () => {
    const run = async (props: {userId: string; unban: boolean; reason?: any}) => {
      ;(constants.isAdminId as jest.Mock).mockReturnValue(false)
      ;(sharedUtils.getPrivateUser as jest.Mock).mockResolvedValue({email: 'back@example.com'})
      await banUser(props, {uid: '321'} as AuthedUser, {} as any)
    }

    it('is cleared when a moderator lifts the ban', async () => {
      await run({userId: '123', unban: true})
      expect(bannedEmails.forgetBannedEmail).toBeCalledWith(mockPg, 'back@example.com')
    })

    it('is kept while the account stays banned', async () => {
      await run({userId: '123', unban: false, reason: 'confirmed_abuse'})
      expect(bannedEmails.forgetBannedEmail).not.toBeCalled()
    })

    it('does not fail the unban when it cannot be cleared', async () => {
      ;(bannedEmails.forgetBannedEmail as jest.Mock).mockRejectedValue(new Error('no key'))
      await expect(run({userId: '123', unban: true})).resolves.toBeUndefined()
      expect(supabaseUsers.updateUser).toBeCalledWith('123', {
        isBannedFromPosting: false,
        banReason: null,
      })
    })
  })
  describe('when an error occurs', () => {
    it('throw if the ban requester is not a mod or admin', async () => {
      const mockUser = {
        userId: '123',
        unban: false,
      }
      const mockAuth = {uid: '321'} as AuthedUser
      const mockReq = {} as any

      ;(throwErrorIfNotMod as jest.Mock).mockRejectedValue(
        new Error(`User ${mockAuth.uid} must be an admin or trusted to perform this action.`),
      )

      await expect(banUser(mockUser, mockAuth, mockReq)).rejects.toThrowError(
        `User ${mockAuth.uid} must be an admin or trusted to perform this action.`,
      )
      expect(throwErrorIfNotMod).toBeCalledWith(mockAuth.uid)
    })

    it('throw if the ban target is an admin', async () => {
      const mockUser = {
        userId: '123',
        unban: false,
      }
      const mockAuth = {uid: '321'} as AuthedUser
      const mockReq = {} as any

      ;(constants.isAdminId as jest.Mock).mockReturnValue(true)

      await expect(banUser(mockUser, mockAuth, mockReq)).rejects.toThrowError('Cannot ban admin')
      expect(throwErrorIfNotMod).toBeCalledWith(mockAuth.uid)
      expect(constants.isAdminId).toBeCalledWith(mockUser.userId)
    })
  })
})
