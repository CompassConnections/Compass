jest.mock('shared/supabase/init')
jest.mock('shared/compatibility/compute-scores')
jest.mock('shared/supabase/utils')
jest.mock('common/supabase/users')
jest.mock('email/functions/helpers')
jest.mock('api/set-last-online-time')
jest.mock('firebase-admin', () => ({
  auth: jest.fn(() => ({
    getUser: jest.fn(),
  })),
}))
jest.mock('shared/utils')
jest.mock('shared/analytics')
jest.mock('shared/firebase-utils')
jest.mock('shared/helpers/generate-and-update-avatar-urls')
jest.mock('common/util/object')
jest.mock('common/user-notification-preferences')
jest.mock('common/util/clean-username')
jest.mock('shared/monitoring/log')
jest.mock('common/hosting/constants')
jest.mock('shared/profiles/parse-photos')
jest.mock('common/discord/core')
jest.mock('common/util/try-catch')
jest.mock('common/util/time')
jest.mock('api/validate-username')
jest.mock('common/logger')
jest.mock('shared/moderation/vpn-check')
jest.mock('shared/moderation/banned-emails')
jest.mock('shared/moderation/banned-networks')
jest.mock('shared/supabase/users')

import {createUserAndProfile} from 'api/create-user-and-profile'
import {AuthedUser} from 'api/helpers/endpoint'
import * as apiSetLastTimeOnline from 'api/set-last-online-time'
import * as validateUsernameModule from 'api/validate-username'
import {sendDiscordMessage} from 'common/discord/core'
import * as hostingConstants from 'common/hosting/constants'
import * as supabaseUsers from 'common/supabase/users'
import * as usernameUtils from 'common/util/clean-username'
import * as objectUtils from 'common/util/object'
import * as timeUtils from 'common/util/time'
import * as emailHelpers from 'email/functions/helpers'
import * as firebaseAdmin from 'firebase-admin'
import * as sharedAnalytics from 'shared/analytics'
import {recomputeCompatibilityScoresForUser} from 'shared/compatibility/compute-scores'
import * as firebaseUtils from 'shared/firebase-utils'
import * as avatarHelpers from 'shared/helpers/generate-and-update-avatar-urls'
import * as bannedEmails from 'shared/moderation/banned-emails'
import * as bannedNetworks from 'shared/moderation/banned-networks'
import * as vpnCheck from 'shared/moderation/vpn-check'
import * as parsePhotos from 'shared/profiles/parse-photos'
import * as supabaseInit from 'shared/supabase/init'
import * as sharedSupabaseUsers from 'shared/supabase/users'
import * as supabaseUtils from 'shared/supabase/utils'
import * as sharedUtils from 'shared/utils'

describe('createUserAndProfile', () => {
  const originalIsLocal = (hostingConstants as any).IS_LOCAL
  let mockPg = {} as any

  beforeEach(() => {
    jest.resetAllMocks()
    mockPg = {
      oneOrNone: jest.fn(),
      one: jest.fn(),
      tx: jest.fn(async (cb: any) => {
        const mockTx = {
          oneOrNone: jest.fn(),
          one: jest.fn(),
        }
        return cb(mockTx)
      }),
    }
    ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(mockPg)
    ;(firebaseAdmin.auth as jest.Mock).mockReturnValue({
      getUser: jest.fn().mockResolvedValue({email: 'test@test.com'}),
    })
    ;(sharedUtils.getUserByUsername as jest.Mock).mockResolvedValue(false)
    ;(vpnCheck.lookupVpnNetwork as jest.Mock).mockResolvedValue(null)
    ;(vpnCheck.isVpnTableComplete as jest.Mock).mockReturnValue(true)
    ;(bannedNetworks.findBannedNetwork as jest.Mock).mockResolvedValue(null)
    ;(bannedEmails.findBannedEmail as jest.Mock).mockResolvedValue(null)
    // `common/util/object` is auto-mocked, which leaves `removeUndefinedProps` returning `undefined`.
    // It is a pure helper that always returns an object, so `undefined` is not a stand-in for
    // anything the real one can do — it is a state the handler cannot reach in production, and a test
    // that manufactures it only proves things about a function that does not exist. Default it to
    // pass-through here; the tests that care what it returned still override it.
    ;(objectUtils.removeUndefinedProps as jest.Mock).mockImplementation((o) => o)
  })

  afterEach(() => {
    jest.restoreAllMocks()
    Object.defineProperty(hostingConstants, 'IS_LOCAL', {
      value: originalIsLocal,
      writable: true,
    })
  })

  describe('when given valid input', () => {
    it('should successfully create a user and profile', async () => {
      Object.defineProperty(hostingConstants, 'IS_LOCAL', {
        value: false,
        writable: true,
      })
      const mockProps = {
        deviceToken: 'mockDeviceToken',
        username: 'mockUsername',
        name: 'mockName',
        link: {mockLink: 'mockLinkData'},
        profile: {
          city: 'mockCity',
          gender: 'mockGender',
          looking_for_matches: true,
          photo_urls: ['mockPhotoUrl1'],
          pinned_url: 'mockPinnedUrl',
          pref_gender: ['mockPrefGender'],
          pref_relation_styles: ['mockPrefRelationStyles'],
          visibility: 'public' as 'public' | 'member',
          wants_kids_strength: 2,
        },
      }
      const mockAuth = {uid: '321'} as AuthedUser
      const mockReferer = {
        headers: {
          referer: 'mockReferer',
        },
      }
      const mockReq = {get: jest.fn().mockReturnValue(mockReferer)} as any
      const mockIp = 'mockIP'
      const mockBucket = {} as any
      const mockAvatarUrl = 'mockGeneratedAvatarUrl'
      const mockNewUserRow = {
        created_time: 'mockCreatedTime',
        data: {mockNewUserJson: 'mockNewUserJsonData'},
        id: 'mockNewUserId',
        name: 'mockName',
        name_username_vector: 'mockNameUsernameVector',
        username: 'mockUsername',
      }
      const mockPrivateUserRow = {
        data: {mockPrivateUserJson: 'mockPrivateUserJsonData'},
        id: 'mockPrivateUserId',
      }

      const mockNewProfileRow = {
        id: 'mockProfileId',
        user_id: 'mockUserId',
        // Add other profile fields as needed for the test
      }

      ;(sharedAnalytics.getIp as jest.Mock).mockReturnValue(mockIp)
      ;(usernameUtils.cleanDisplayName as jest.Mock).mockReturnValue('mockName')
      ;(firebaseUtils.getBucket as jest.Mock).mockReturnValue(mockBucket)
      ;(avatarHelpers.generateAvatarUrl as jest.Mock).mockResolvedValue(mockAvatarUrl)
      ;(validateUsernameModule.validateUsername as jest.Mock).mockResolvedValue({valid: true})
      ;(firebaseAdmin.auth as jest.Mock).mockReturnValue({
        getUser: jest.fn().mockResolvedValue({email: 'test@test.com'}),
      })
      ;(parsePhotos.removePinnedUrlFromPhotoUrls as jest.Mock).mockReturnValue({
        ...mockProps.profile,
      })
      ;(mockPg.tx as jest.Mock).mockImplementation(async (cb: any) => {
        const mockTx = {
          oneOrNone: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(null),
          one: jest.fn(),
          manyOrNone: jest.fn().mockResolvedValue([]),
        }
        return cb(mockTx)
      })
      ;(supabaseUtils.insert as jest.Mock)
        .mockResolvedValueOnce(mockNewUserRow)
        .mockResolvedValueOnce(mockPrivateUserRow)
        .mockResolvedValueOnce(mockNewProfileRow)
      ;(supabaseUsers.convertUser as jest.Mock).mockReturnValue(mockNewUserRow)
      ;(supabaseUsers.convertPrivateUser as jest.Mock).mockReturnValue(mockPrivateUserRow)

      const results: any = await createUserAndProfile(mockProps, mockAuth, mockReq)

      expect(results.result.user).toEqual(mockNewUserRow)
      expect(results.result.privateUser).toEqual(mockPrivateUserRow)
      expect(usernameUtils.cleanDisplayName).toBeCalledTimes(1)
      expect(usernameUtils.cleanDisplayName).toHaveBeenCalledWith(mockProps.name)
      expect(firebaseUtils.getBucket).toBeCalledTimes(1)
      expect(avatarHelpers.generateAvatarUrl).toBeCalledTimes(0)
      expect(validateUsernameModule.validateUsername).toBeCalledTimes(1)
      expect(validateUsernameModule.validateUsername).toHaveBeenCalledWith(mockProps.username)
      expect(parsePhotos.removePinnedUrlFromPhotoUrls).toBeCalledTimes(1)
      expect(parsePhotos.removePinnedUrlFromPhotoUrls).toHaveBeenCalledWith(mockProps.profile)
      expect(mockPg.tx).toBeCalledTimes(1)
      expect(supabaseUtils.insert).toBeCalledTimes(3)
      expect(supabaseUtils.insert).toHaveBeenNthCalledWith(
        1,
        expect.any(Object),
        'users',
        expect.objectContaining({
          id: mockAuth.uid,
          name: 'mockName',
          username: mockProps.username,
        }),
      )
      expect(supabaseUtils.insert).toHaveBeenNthCalledWith(
        2,
        expect.any(Object),
        'private_users',
        expect.objectContaining({
          id: mockAuth.uid,
        }),
      )
      expect(supabaseUtils.insert).toHaveBeenNthCalledWith(
        3,
        expect.any(Object),
        'profiles',
        expect.objectContaining({
          user_id: mockAuth.uid,
        }),
      )
      ;(sharedAnalytics.track as jest.Mock).mockResolvedValue(null)
      ;(emailHelpers.sendWelcomeEmail as jest.Mock).mockResolvedValue(null)
      ;(apiSetLastTimeOnline.setLastOnlineTimeUser as jest.Mock).mockResolvedValue(null)
      ;(timeUtils.sleep as jest.Mock).mockResolvedValue(null)
      ;(sendDiscordMessage as jest.Mock).mockResolvedValue(null)
      ;(mockPg.one as jest.Mock).mockResolvedValue({count: 10})

      await results.continue()

      expect(sharedAnalytics.track).toBeCalledTimes(1)
      expect(sharedAnalytics.track).toBeCalledWith(mockAuth.uid, 'create profile', {
        username: mockNewUserRow.username,
      })
      expect(emailHelpers.sendWelcomeEmail).toBeCalledTimes(1)
      expect(emailHelpers.sendWelcomeEmail).toBeCalledWith(mockNewUserRow, mockPrivateUserRow, {
        mentionSpaces: true,
      })
      expect(apiSetLastTimeOnline.setLastOnlineTimeUser).toBeCalledTimes(1)
      expect(apiSetLastTimeOnline.setLastOnlineTimeUser).toBeCalledWith(mockAuth.uid)
      expect(sendDiscordMessage).toBeCalledTimes(1)
      // The new member's pair scores: nothing else computes them before a prompt is answered.
      expect(recomputeCompatibilityScoresForUser).toBeCalledTimes(1)
      expect(recomputeCompatibilityScoresForUser).toBeCalledWith(mockAuth.uid)
    })

    it('should use suggested username when provided username is invalid', async () => {
      const mockProps = {
        deviceToken: 'mockDeviceToken',
        username: 'invalid!username',
        name: 'mockName',
        link: {},
        profile: {
          city: 'mockCity',
          gender: 'mockGender',
          visibility: 'public' as 'public' | 'member',
        },
      }
      const mockAuth = {uid: '321'} as AuthedUser
      const mockReferer = {
        headers: {
          referer: 'mockReferer',
        },
      }
      const mockReq = {get: jest.fn().mockReturnValue(mockReferer)} as any
      const mockIp = 'mockIP'
      const mockBucket = {} as any
      const mockAvatarUrl = 'mockGeneratedAvatarUrl'
      const mockNewUserRow = {
        created_time: 'mockCreatedTime',
        data: {},
        id: 'mockNewUserId',
        name: 'mockName',
        name_username_vector: 'mockNameUsernameVector',
        username: 'suggestedUsername',
      }
      const mockPrivateUserRow = {
        data: {},
        id: 'mockPrivateUserId',
      }

      const mockNewProfileRow = {
        id: 'mockProfileId',
        user_id: 'mockUserId',
      }

      ;(sharedAnalytics.getIp as jest.Mock).mockReturnValue(mockIp)
      ;(usernameUtils.cleanDisplayName as jest.Mock).mockReturnValue('mockName')
      ;(firebaseUtils.getBucket as jest.Mock).mockReturnValue(mockBucket)
      ;(avatarHelpers.generateAvatarUrl as jest.Mock).mockResolvedValue(mockAvatarUrl)
      ;(validateUsernameModule.validateUsername as jest.Mock).mockResolvedValue({
        valid: true,
        suggestedUsername: 'suggestedUsername',
      })
      ;(parsePhotos.removePinnedUrlFromPhotoUrls as jest.Mock).mockReturnValue(mockProps.profile)
      ;(objectUtils.removeUndefinedProps as jest.Mock)
        .mockReturnValueOnce({mockNewUserJson: 'mockNewUserJsonData'})
        .mockReturnValueOnce({mockPrivateUserJson: 'mockPrivateUserJsonData'})
      ;(mockPg.tx as jest.Mock).mockImplementation(async (cb: any) => {
        const mockTx = {
          oneOrNone: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(null),
          one: jest.fn(),
          manyOrNone: jest.fn().mockResolvedValue([]),
        }
        return cb(mockTx)
      })
      ;(supabaseUtils.insert as jest.Mock)
        .mockResolvedValueOnce(mockNewUserRow)
        .mockResolvedValueOnce(mockPrivateUserRow)
        .mockResolvedValueOnce(mockNewProfileRow)
      ;(supabaseUsers.convertUser as jest.Mock).mockReturnValue(mockNewUserRow)
      ;(supabaseUsers.convertPrivateUser as jest.Mock).mockReturnValue(mockPrivateUserRow)

      const results: any = await createUserAndProfile(mockProps, mockAuth, mockReq)

      expect(results.result.user).toEqual(mockNewUserRow)
      expect(supabaseUtils.insert).toHaveBeenNthCalledWith(
        1,
        expect.any(Object),
        'users',
        expect.objectContaining({
          username: 'suggestedUsername',
        }),
      )
    })

    it('should ban user from posting if device token is banned', async () => {
      ;(bannedNetworks.findBannedNetwork as jest.Mock).mockResolvedValue({
        kind: 'device',
        network: null,
        sourceUserId: null,
        sourceUsername: null,
        note: 'Hand-curated repeat abuser',
      })
      const mockProps = {
        deviceToken: 'fa807d664415',
        username: 'mockUsername',
        name: 'mockName',
        link: {},
        profile: {
          city: 'mockCity',
          gender: 'mockGender',
          visibility: 'public' as 'public' | 'member',
        },
      }
      const mockAuth = {uid: '321'} as AuthedUser
      const mockReferer = {
        headers: {
          referer: 'mockReferer',
        },
      }
      const mockReq = {get: jest.fn().mockReturnValue(mockReferer)} as any
      const mockIp = 'mockIP'
      const mockBucket = {} as any
      const mockAvatarUrl = 'mockGeneratedAvatarUrl'
      const mockNewUserRow = {
        created_time: 'mockCreatedTime',
        id: 'mockNewUserId',
        name: 'mockName',
        name_username_vector: 'mockNameUsernameVector',
        username: 'mockUsername',
        is_banned_from_posting: true,
      }
      const mockPrivateUserRow = {
        data: {},
        id: 'mockPrivateUserId',
      }

      const mockNewProfileRow = {
        id: 'mockProfileId',
        user_id: 'mockUserId',
      }

      ;(sharedAnalytics.getIp as jest.Mock).mockReturnValue(mockIp)
      ;(usernameUtils.cleanDisplayName as jest.Mock).mockReturnValue('mockName')
      ;(firebaseUtils.getBucket as jest.Mock).mockReturnValue(mockBucket)
      ;(avatarHelpers.generateAvatarUrl as jest.Mock).mockResolvedValue(mockAvatarUrl)
      ;(validateUsernameModule.validateUsername as jest.Mock).mockResolvedValue({valid: true})
      ;(parsePhotos.removePinnedUrlFromPhotoUrls as jest.Mock).mockReturnValue(mockProps.profile)
      ;(mockPg.tx as jest.Mock).mockImplementation(async (cb: any) => {
        const mockTx = {
          oneOrNone: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(null),
          one: jest.fn(),
          manyOrNone: jest.fn().mockResolvedValue([]),
        }
        return cb(mockTx)
      })
      ;(supabaseUtils.insert as jest.Mock)
        .mockResolvedValueOnce(mockNewUserRow)
        .mockResolvedValueOnce(mockPrivateUserRow)
        .mockResolvedValueOnce(mockNewProfileRow)
      ;(supabaseUsers.convertUser as jest.Mock).mockReturnValue(mockNewUserRow)
      ;(supabaseUsers.convertPrivateUser as jest.Mock).mockReturnValue(mockPrivateUserRow)

      await createUserAndProfile(mockProps, mockAuth, mockReq)

      expect(bannedNetworks.findBannedNetwork).toHaveBeenCalledWith(
        expect.any(Object),
        mockIp,
        'fa807d664415',
      )
      // A device match keeps the full lockout: no provisional reason.
      expect(supabaseUtils.insert).toHaveBeenCalledWith(
        expect.any(Object),
        'users',
        expect.objectContaining({
          is_banned_from_posting: true,
          ban_reason: null,
        }),
      )
    })
  })

  describe('when the signup comes from behind a VPN', () => {
    // A real M247 address one of our confirmed-abuse accounts signed up from, and an address on an
    // ordinary network. Which one is a VPN comes from the mocked lookup — the prefix tables are
    // fetched at runtime, and covered on their own in backend/shared/tests/unit/vpn-check.
    const VPN_IP = '37.120.236.26'
    const ISP_IP = '8.8.8.8'
    const M247 = {asn: 9009, name: 'M247'}

    const runSignup = async (opts: {ip: string; email?: string}) => {
      const mockProps = {
        deviceToken: 'someUnbannedDeviceToken',
        username: 'mockUsername',
        name: 'mockName',
        link: {},
        profile: {
          city: 'mockCity',
          gender: 'mockGender',
          visibility: 'public' as 'public' | 'member',
        },
      }
      const mockAuth = {uid: '321'} as AuthedUser
      const mockReq = {get: jest.fn()} as any
      const mockNewUserRow = {
        created_time: 'mockCreatedTime',
        id: 'mockNewUserId',
        name: 'mockName',
        username: 'mockUsername',
      }

      ;(firebaseAdmin.auth as jest.Mock).mockReturnValue({
        getUser: jest.fn().mockResolvedValue({email: opts.email ?? 'test@test.com'}),
      })
      ;(sharedAnalytics.getIp as jest.Mock).mockReturnValue(opts.ip)
      ;(vpnCheck.lookupVpnNetwork as jest.Mock).mockResolvedValue(opts.ip === VPN_IP ? M247 : null)
      ;(usernameUtils.cleanDisplayName as jest.Mock).mockReturnValue('mockName')
      ;(firebaseUtils.getBucket as jest.Mock).mockReturnValue({} as any)
      ;(avatarHelpers.generateAvatarUrl as jest.Mock).mockResolvedValue('mockAvatarUrl')
      ;(validateUsernameModule.validateUsername as jest.Mock).mockResolvedValue({valid: true})
      ;(parsePhotos.removePinnedUrlFromPhotoUrls as jest.Mock).mockReturnValue(mockProps.profile)
      ;(mockPg.tx as jest.Mock).mockImplementation(async (cb: any) => {
        const mockTx = {
          oneOrNone: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(null),
          one: jest.fn(),
          manyOrNone: jest.fn().mockResolvedValue([]),
        }
        return cb(mockTx)
      })
      ;(supabaseUtils.insert as jest.Mock)
        .mockResolvedValueOnce(mockNewUserRow)
        .mockResolvedValueOnce({data: {}, id: 'mockPrivateUserId'})
        .mockResolvedValueOnce({id: 'mockProfileId', user_id: 'mockUserId'})
      ;(supabaseUsers.convertUser as jest.Mock).mockReturnValue(mockNewUserRow)
      ;(supabaseUsers.convertPrivateUser as jest.Mock).mockReturnValue({})

      return createUserAndProfile(mockProps, mockAuth, mockReq)
    }

    const runAndContinue = async (opts: {ip: string; email?: string}) => {
      const {continue: continuation} = (await runSignup(opts)) as any
      await continuation()
    }

    const holdApplied = () => (sharedSupabaseUsers.updateUser as jest.Mock).mock.calls[0]
    const reportsPost = () =>
      (sendDiscordMessage as jest.Mock).mock.calls.find((c) => c[1] === 'reports')

    it('checks within the request, with a bounded wait, before the response goes out', async () => {
      // Cloud Run only gives the instance CPU while a request is in flight; a check left for after
      // the response is a check that never runs on a cold instance (the 8 October 2026 miss).
      await runSignup({ip: VPN_IP})
      expect(vpnCheck.lookupVpnNetwork).toHaveBeenCalledTimes(1)
      const [, maxWaitMs] = (vpnCheck.lookupVpnNetwork as jest.Mock).mock.calls[0]
      expect(maxWaitMs).toBeGreaterThan(0)
      expect(maxWaitMs).toBeLessThanOrEqual(15_000)
      expect(sharedSupabaseUsers.updateUser).toHaveBeenCalled()
    })

    it('puts the account on hold under review', async () => {
      await runSignup({ip: VPN_IP})
      expect(holdApplied()).toEqual([
        'mockNewUserId',
        {isBannedFromPosting: true, banReason: 'under_review'},
      ])
    })

    it('tells the client about the hold in the signup response', async () => {
      const {result} = (await runSignup({ip: VPN_IP})) as any
      expect(result.user).toMatchObject({isBannedFromPosting: true, banReason: 'under_review'})
    })

    // A quiet hold (`isQuietHold`): the cause is what keeps the "on hold" notice off the first
    // screen, so it is stored and it rides on the response.
    it('records the hold as the review of a signup, and says so in the response', async () => {
      const {result} = (await runSignup({ip: VPN_IP})) as any
      expect(sharedSupabaseUsers.updatePrivateUser).toHaveBeenCalledWith(
        expect.anything(),
        'mockNewUserId',
        {holdCause: 'signup_review'},
      )
      expect(result.privateUser).toMatchObject({holdCause: 'signup_review'})
    })

    it('sends no cause for a signup that is not held', async () => {
      const {result} = (await runSignup({ip: ISP_IP})) as any
      expect(result.privateUser?.holdCause).toBeUndefined()
    })

    it('posts to the reports channel so a human picks it up', async () => {
      await runSignup({ip: VPN_IP})
      const post = reportsPost()
      expect(post).toBeDefined()
      expect(post[0]).toContain('M247')
      expect(post[0]).toContain(VPN_IP)
    })

    it('leaves an ordinary ISP signup alone', async () => {
      const {result} = (await runSignup({ip: ISP_IP})) as any
      expect(sharedSupabaseUsers.updateUser).not.toHaveBeenCalled()
      expect(reportsPost()).toBeUndefined()
      expect(result.user.isBannedFromPosting).toBeFalsy()
    })

    it('does not check again after the response when the tables were complete', async () => {
      await runAndContinue({ip: ISP_IP})
      expect(vpnCheck.lookupVpnNetwork).toHaveBeenCalledTimes(1)
    })

    it('tries once more after the response when the tables were not complete', async () => {
      // First pass: tables missing a network, no hit. Second pass, after the response: the load
      // has landed and the address is on a listed network.
      ;(vpnCheck.isVpnTableComplete as jest.Mock).mockReturnValueOnce(false).mockReturnValue(true)
      ;(vpnCheck.lookupVpnNetwork as jest.Mock).mockResolvedValueOnce(null).mockResolvedValue(M247)
      await runAndContinue({ip: VPN_IP})
      expect(vpnCheck.lookupVpnNetwork).toHaveBeenCalledTimes(2)
      expect(holdApplied()).toEqual([
        'mockNewUserId',
        {isBannedFromPosting: true, banReason: 'under_review'},
      ])
    })

    it('never holds an Apple Hide My Email signup, whatever the IP says', async () => {
      await runAndContinue({ip: VPN_IP, email: 'xyz123@privaterelay.appleid.com'})
      expect(vpnCheck.lookupVpnNetwork).not.toHaveBeenCalled()
      expect(sharedSupabaseUsers.updateUser).not.toHaveBeenCalled()
      expect(reportsPost()).toBeUndefined()
    })

    it('still creates the account when the hold cannot be written', async () => {
      ;(sharedSupabaseUsers.updateUser as jest.Mock).mockRejectedValue(new Error('db down'))
      const {result} = (await runSignup({ip: VPN_IP})) as any
      expect(result.user.username).toBe('mockUsername')
    })

    it('still creates the account when the lookup itself blows up', async () => {
      ;(vpnCheck.lookupVpnNetwork as jest.Mock).mockRejectedValueOnce(new Error('ripe down'))
      const {result} = (await runSignup({ip: VPN_IP})) as any
      expect(result.user.username).toBe('mockUsername')
      expect(sharedSupabaseUsers.updateUser).not.toHaveBeenCalled()
    })
  })

  describe('when the signup matches the banned-networks list', () => {
    const IP = '197.211.63.217'
    const ipMatch = {
      kind: 'ip',
      network: '197.211.63.217/32',
      sourceUserId: 'abuserId',
      sourceUsername: 'abuser',
      note: null,
    }

    const runSignup = async () => {
      const mockProps = {
        deviceToken: 'someDeviceToken',
        username: 'mockUsername',
        name: 'mockName',
        link: {},
        profile: {
          city: 'mockCity',
          gender: 'mockGender',
          visibility: 'public' as 'public' | 'member',
        },
      }
      const mockNewUserRow = {
        created_time: 'mockCreatedTime',
        id: 'mockNewUserId',
        name: 'mockName',
        username: 'mockUsername',
        is_banned_from_posting: true,
        ban_reason: 'under_review',
      }
      ;(sharedAnalytics.getIp as jest.Mock).mockReturnValue(IP)
      ;(usernameUtils.cleanDisplayName as jest.Mock).mockReturnValue('mockName')
      ;(firebaseUtils.getBucket as jest.Mock).mockReturnValue({} as any)
      ;(avatarHelpers.generateAvatarUrl as jest.Mock).mockResolvedValue('mockAvatarUrl')
      ;(validateUsernameModule.validateUsername as jest.Mock).mockResolvedValue({valid: true})
      ;(parsePhotos.removePinnedUrlFromPhotoUrls as jest.Mock).mockReturnValue(mockProps.profile)
      ;(mockPg.tx as jest.Mock).mockImplementation(async (cb: any) => {
        const mockTx = {
          oneOrNone: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(null),
          one: jest.fn(),
          manyOrNone: jest.fn().mockResolvedValue([]),
        }
        return cb(mockTx)
      })
      ;(supabaseUtils.insert as jest.Mock)
        .mockResolvedValueOnce(mockNewUserRow)
        .mockResolvedValueOnce({data: {}, id: 'mockPrivateUserId'})
        .mockResolvedValueOnce({id: 'mockProfileId', user_id: 'mockUserId'})
      ;(supabaseUsers.convertUser as jest.Mock).mockReturnValue(mockNewUserRow)
      ;(supabaseUsers.convertPrivateUser as jest.Mock).mockReturnValue({})

      return createUserAndProfile(mockProps, {uid: '321'} as AuthedUser, {get: jest.fn()} as any)
    }

    const reportsPost = () =>
      (sendDiscordMessage as jest.Mock).mock.calls.find((c) => c[1] === 'reports')

    beforeEach(() => {
      ;(bannedNetworks.findBannedNetwork as jest.Mock).mockResolvedValue(ipMatch)
    })

    it('holds an IP match for review rather than locking it out', async () => {
      await runSignup()
      expect(supabaseUtils.insert).toHaveBeenCalledWith(
        expect.any(Object),
        'users',
        expect.objectContaining({is_banned_from_posting: true, ban_reason: 'under_review'}),
      )
    })

    it('posts to the reports channel naming the earlier account', async () => {
      await runSignup()
      const post = reportsPost()
      expect(post).toBeDefined()
      expect(post[0]).toContain(IP)
      expect(post[0]).toContain('@abuser')
    })

    it('skips the VPN check, which would add nothing', async () => {
      await runSignup()
      expect(vpnCheck.lookupVpnNetwork).not.toHaveBeenCalled()
    })

    it('still creates the account when the reports post fails', async () => {
      ;(sendDiscordMessage as jest.Mock).mockRejectedValue(new Error('discord down'))
      const {result} = (await runSignup()) as any
      expect(result.user.username).toBe('mockUsername')
    })
  })

  // backend/shared/src/moderation/banned-emails.ts: deleting an account is not a way out of a ban.
  describe('when the address is that of an account deleted while banned', () => {
    const runSignup = async () => {
      const mockProps = {
        deviceToken: 'someDeviceToken',
        username: 'mockUsername',
        name: 'mockName',
        link: {},
        profile: {
          city: 'mockCity',
          gender: 'mockGender',
          visibility: 'public' as 'public' | 'member',
        },
      }
      const mockNewUserRow = {
        created_time: 'mockCreatedTime',
        id: 'mockNewUserId',
        name: 'mockName',
        username: 'mockUsername',
        is_banned_from_posting: true,
      }
      ;(sharedAnalytics.getIp as jest.Mock).mockReturnValue('203.0.113.9')
      ;(usernameUtils.cleanDisplayName as jest.Mock).mockReturnValue('mockName')
      ;(firebaseUtils.getBucket as jest.Mock).mockReturnValue({} as any)
      ;(avatarHelpers.generateAvatarUrl as jest.Mock).mockResolvedValue('mockAvatarUrl')
      ;(validateUsernameModule.validateUsername as jest.Mock).mockResolvedValue({valid: true})
      ;(parsePhotos.removePinnedUrlFromPhotoUrls as jest.Mock).mockReturnValue(mockProps.profile)
      ;(mockPg.tx as jest.Mock).mockImplementation(async (cb: any) => {
        const mockTx = {
          oneOrNone: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(null),
          one: jest.fn(),
          manyOrNone: jest.fn().mockResolvedValue([]),
        }
        return cb(mockTx)
      })
      ;(supabaseUtils.insert as jest.Mock)
        .mockResolvedValueOnce(mockNewUserRow)
        .mockResolvedValueOnce({data: {}, id: 'mockPrivateUserId'})
        .mockResolvedValueOnce({id: 'mockProfileId', user_id: 'mockUserId'})
      ;(supabaseUsers.convertUser as jest.Mock).mockReturnValue(mockNewUserRow)
      ;(supabaseUsers.convertPrivateUser as jest.Mock).mockReturnValue({})

      return createUserAndProfile(mockProps, {uid: '321'} as AuthedUser, {get: jest.fn()} as any)
    }
    const insertedUser = () =>
      (supabaseUtils.insert as jest.Mock).mock.calls.find((c) => c[1] === 'users')?.[2]
    const reportsPost = () =>
      (sendDiscordMessage as jest.Mock).mock.calls.find((c) => c[1] === 'reports')

    it('looks the address up, in the signup’s transaction', async () => {
      await runSignup()
      expect(bannedEmails.findBannedEmail).toHaveBeenCalledWith(
        expect.objectContaining({oneOrNone: expect.any(Function)}),
        'test@test.com',
      )
    })

    it('carries a confirmed ban over to the new account', async () => {
      ;(bannedEmails.findBannedEmail as jest.Mock).mockResolvedValue({
        banReason: 'confirmed_abuse',
        lockedOut: true,
      })
      await runSignup()
      expect(insertedUser()).toMatchObject({
        is_banned_from_posting: true,
        ban_reason: 'confirmed_abuse',
      })
    })

    it('starts the new account on hold when the old one was deleted under a hold', async () => {
      ;(bannedEmails.findBannedEmail as jest.Mock).mockResolvedValue({
        banReason: 'auto_rate_limit',
        lockedOut: false,
      })
      await runSignup()
      // For a moderator to review, not the automatic reason: nothing tripped on this account.
      expect(insertedUser()).toMatchObject({
        is_banned_from_posting: true,
        ban_reason: 'under_review',
      })
    })

    it('keeps a device lockout over a hold carried with the address', async () => {
      ;(bannedNetworks.findBannedNetwork as jest.Mock).mockResolvedValue({
        kind: 'device',
        network: null,
        sourceUserId: 'abuserId',
        sourceUsername: 'abuser',
        note: null,
      })
      ;(bannedEmails.findBannedEmail as jest.Mock).mockResolvedValue({
        banReason: 'under_review',
        lockedOut: false,
      })
      await runSignup()
      expect(insertedUser()).toMatchObject({is_banned_from_posting: true, ban_reason: null})
    })

    it('tells the moderators, without the address, and skips the VPN check', async () => {
      ;(bannedEmails.findBannedEmail as jest.Mock).mockResolvedValue({
        banReason: 'confirmed_abuse',
        lockedOut: true,
      })
      await runSignup()
      const post = reportsPost()
      expect(post[0]).toContain('address of a deleted banned account')
      expect(post[0]).not.toContain('test@test.com')
      // A provisional VPN hold would soften the lockout.
      expect(vpnCheck.lookupVpnNetwork).not.toHaveBeenCalled()
      expect(sharedSupabaseUsers.updateUser).not.toHaveBeenCalled()
    })

    it('leaves an address nobody banned alone', async () => {
      await runSignup()
      expect(insertedUser()).toMatchObject({is_banned_from_posting: false, ban_reason: null})
    })
  })
  describe('when an error occurs', () => {
    it('should throw if the user already exists', async () => {
      const mockProps = {
        deviceToken: 'mockDeviceToken',
        username: 'mockUsername',
        name: 'mockName',
        link: {},
        profile: {
          city: 'mockCity',
          gender: 'mockGender',
          visibility: 'public' as 'public' | 'member',
        },
      }
      const mockAuth = {uid: '321'} as AuthedUser
      const mockReferer = {
        headers: {
          referer: 'mockReferer',
        },
      }
      const mockReq = {get: jest.fn().mockReturnValue(mockReferer)} as any
      const mockIp = 'mockIP'
      const mockBucket = {} as any
      const mockAvatarUrl = 'mockGeneratedAvatarUrl'

      ;(sharedAnalytics.getIp as jest.Mock).mockReturnValue(mockIp)
      ;(usernameUtils.cleanDisplayName as jest.Mock).mockReturnValue('mockName')
      ;(firebaseUtils.getBucket as jest.Mock).mockReturnValue(mockBucket)
      ;(avatarHelpers.generateAvatarUrl as jest.Mock).mockResolvedValue(mockAvatarUrl)
      ;(validateUsernameModule.validateUsername as jest.Mock).mockResolvedValue({valid: true})
      ;(parsePhotos.removePinnedUrlFromPhotoUrls as jest.Mock).mockReturnValue(mockProps.profile)
      ;(mockPg.tx as jest.Mock).mockImplementation(async (cb: any) => {
        const mockTx = {
          oneOrNone: jest
            .fn()
            .mockResolvedValueOnce({id: 'existingUserId'})
            .mockResolvedValueOnce({id: 'existingProfileId'}),
          one: jest.fn(),
          manyOrNone: jest.fn().mockResolvedValue([]),
        }
        return cb(mockTx)
      })

      await expect(createUserAndProfile(mockProps, mockAuth, mockReq)).rejects.toThrowError(
        'An account for this user already exists',
      )
    })

    it('answers a conflict, not a server error, to the second of two requests sent at once', async () => {
      const mockProps = {
        deviceToken: 'mockDeviceToken',
        username: 'mockUsername',
        name: 'mockName',
        link: {},
        profile: {
          city: 'mockCity',
          gender: 'mockGender',
          visibility: 'public' as 'public' | 'member',
        },
      }
      const mockAuth = {uid: '321'} as AuthedUser
      const mockReq = {get: jest.fn().mockReturnValue({headers: {referer: 'mockReferer'}})} as any

      ;(sharedAnalytics.getIp as jest.Mock).mockReturnValue('mockIP')
      ;(usernameUtils.cleanDisplayName as jest.Mock).mockReturnValue('mockName')
      ;(firebaseUtils.getBucket as jest.Mock).mockReturnValue({})
      ;(avatarHelpers.generateAvatarUrl as jest.Mock).mockResolvedValue('mockGeneratedAvatarUrl')
      ;(validateUsernameModule.validateUsername as jest.Mock).mockResolvedValue({valid: true})
      ;(parsePhotos.removePinnedUrlFromPhotoUrls as jest.Mock).mockReturnValue(mockProps.profile)
      // The check found nobody: the other request had not inserted yet. It has by the time this
      // one inserts, and Postgres refuses the second row.
      ;(mockPg.tx as jest.Mock).mockImplementation(async (cb: any) =>
        cb({
          oneOrNone: jest.fn().mockResolvedValue(null),
          one: jest.fn(),
          manyOrNone: jest.fn().mockResolvedValue([]),
        }),
      )
      ;(supabaseUtils.insert as jest.Mock).mockRejectedValue(
        Object.assign(new Error('duplicate key value violates unique constraint "users_pkey"'), {
          code: '23505',
          constraint: 'users_pkey',
        }),
      )

      await expect(createUserAndProfile(mockProps, mockAuth, mockReq)).rejects.toMatchObject({
        code: 409,
        message: 'An account for this user already exists',
      })
    })

    it('should throw if the username is already taken', async () => {
      const mockProps = {
        deviceToken: 'mockDeviceToken',
        username: 'takenUsername',
        name: 'mockName',
        link: {},
        profile: {
          city: 'mockCity',
          gender: 'mockGender',
          visibility: 'public' as 'public' | 'member',
        },
      }
      const mockAuth = {uid: '321'} as AuthedUser
      const mockReferer = {
        headers: {
          referer: 'mockReferer',
        },
      }
      const mockReq = {get: jest.fn().mockReturnValue(mockReferer)} as any
      const mockIp = 'mockIP'
      const mockBucket = {} as any
      const mockAvatarUrl = 'mockGeneratedAvatarUrl'
      const mockExistingUser = {id: 'existingUserId', username: 'takenUsername'}

      ;(sharedAnalytics.getIp as jest.Mock).mockReturnValue(mockIp)
      ;(usernameUtils.cleanDisplayName as jest.Mock).mockReturnValue('mockName')
      ;(firebaseUtils.getBucket as jest.Mock).mockReturnValue(mockBucket)
      ;(avatarHelpers.generateAvatarUrl as jest.Mock).mockResolvedValue(mockAvatarUrl)
      ;(validateUsernameModule.validateUsername as jest.Mock).mockResolvedValue({valid: true})
      ;(parsePhotos.removePinnedUrlFromPhotoUrls as jest.Mock).mockReturnValue(mockProps.profile)
      ;(sharedUtils.getUserByUsername as jest.Mock).mockResolvedValue(mockExistingUser)
      ;(mockPg.tx as jest.Mock).mockImplementation(async (cb: any) => {
        const mockTx = {
          oneOrNone: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(mockExistingUser),
          one: jest.fn(),
          manyOrNone: jest.fn().mockResolvedValue([]),
        }
        return cb(mockTx)
      })

      await expect(createUserAndProfile(mockProps, mockAuth, mockReq)).rejects.toThrowError(
        'Username is already taken',
      )
    })

    it('should throw if username is invalid and no suggestion is provided', async () => {
      const mockProps = {
        deviceToken: 'mockDeviceToken',
        username: 'invalid!username',
        name: 'mockName',
        link: {},
        profile: {
          city: 'mockCity',
          gender: 'mockGender',
          visibility: 'public' as 'public' | 'member',
        },
      }
      const mockAuth = {uid: '321'} as AuthedUser
      const mockReferer = {
        headers: {
          referer: 'mockReferer',
        },
      }
      const mockReq = {get: jest.fn().mockReturnValue(mockReferer)} as any
      const mockIp = 'mockIP'
      const mockBucket = {} as any
      const mockAvatarUrl = 'mockGeneratedAvatarUrl'

      ;(sharedAnalytics.getIp as jest.Mock).mockReturnValue(mockIp)
      ;(usernameUtils.cleanDisplayName as jest.Mock).mockReturnValue('mockName')
      ;(firebaseUtils.getBucket as jest.Mock).mockReturnValue(mockBucket)
      ;(avatarHelpers.generateAvatarUrl as jest.Mock).mockResolvedValue(mockAvatarUrl)
      ;(validateUsernameModule.validateUsername as jest.Mock).mockResolvedValue({
        valid: false,
        message: 'Invalid username',
      })
      ;(parsePhotos.removePinnedUrlFromPhotoUrls as jest.Mock).mockReturnValue(mockProps.profile)

      await expect(createUserAndProfile(mockProps, mockAuth, mockReq)).rejects.toThrowError(
        'Invalid username',
      )
    })

    it('should continue without throwing if tracking fails', async () => {
      Object.defineProperty(hostingConstants, 'IS_LOCAL', {
        value: false,
        writable: true,
      })
      const mockProps = {
        deviceToken: 'mockDeviceToken',
        username: 'mockUsername',
        name: 'mockName',
        link: {},
        profile: {
          city: 'mockCity',
          gender: 'mockGender',
          visibility: 'public' as 'public' | 'member',
        },
      }
      const mockAuth = {uid: '321'} as AuthedUser
      const mockReferer = {
        headers: {
          referer: 'mockReferer',
        },
      }
      const mockReq = {get: jest.fn().mockReturnValue(mockReferer)} as any
      const mockIp = 'mockIP'
      const mockBucket = {} as any
      const mockAvatarUrl = 'mockGeneratedAvatarUrl'
      const mockNewUserRow = {
        created_time: 'mockCreatedTime',
        data: {},
        id: 'mockNewUserId',
        name: 'mockName',
        name_username_vector: 'mockNameUsernameVector',
        username: 'mockUsername',
      }
      const mockPrivateUserRow = {
        data: {},
        id: 'mockPrivateUserId',
      }

      const mockNewProfileRow = {
        id: 'mockProfileId',
        user_id: 'mockUserId',
      }

      ;(sharedAnalytics.getIp as jest.Mock).mockReturnValue(mockIp)
      ;(usernameUtils.cleanDisplayName as jest.Mock).mockReturnValue('mockName')
      ;(firebaseUtils.getBucket as jest.Mock).mockReturnValue(mockBucket)
      ;(avatarHelpers.generateAvatarUrl as jest.Mock).mockResolvedValue(mockAvatarUrl)
      ;(validateUsernameModule.validateUsername as jest.Mock).mockResolvedValue({valid: true})
      ;(parsePhotos.removePinnedUrlFromPhotoUrls as jest.Mock).mockReturnValue(mockProps.profile)
      ;(mockPg.tx as jest.Mock).mockImplementation(async (cb: any) => {
        const mockTx = {
          oneOrNone: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(null),
          one: jest.fn(),
          manyOrNone: jest.fn().mockResolvedValue([]),
        }
        return cb(mockTx)
      })
      ;(supabaseUtils.insert as jest.Mock)
        .mockResolvedValueOnce(mockNewUserRow)
        .mockResolvedValueOnce(mockPrivateUserRow)
        .mockResolvedValueOnce(mockNewProfileRow)
      ;(supabaseUsers.convertUser as jest.Mock).mockReturnValue(mockNewUserRow)
      ;(supabaseUsers.convertPrivateUser as jest.Mock).mockReturnValue(mockPrivateUserRow)

      const results: any = await createUserAndProfile(mockProps, mockAuth, mockReq)

      ;(sharedAnalytics.track as jest.Mock).mockRejectedValue(new Error('Tracking failed'))
      const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})

      await results.continue()

      expect(errorSpy).toHaveBeenCalledWith('Failed to track create profile', expect.any(Error))
    })

    it('should continue without throwing if welcome email fails', async () => {
      Object.defineProperty(hostingConstants, 'IS_LOCAL', {
        value: false,
        writable: true,
      })
      const mockProps = {
        deviceToken: 'mockDeviceToken',
        username: 'mockUsername',
        name: 'mockName',
        link: {},
        profile: {
          city: 'mockCity',
          gender: 'mockGender',
          visibility: 'public' as 'public' | 'member',
        },
      }
      const mockAuth = {uid: '321'} as AuthedUser
      const mockReferer = {
        headers: {
          referer: 'mockReferer',
        },
      }
      const mockReq = {get: jest.fn().mockReturnValue(mockReferer)} as any
      const mockIp = 'mockIP'
      const mockBucket = {} as any
      const mockAvatarUrl = 'mockGeneratedAvatarUrl'
      const mockNewUserRow = {
        created_time: 'mockCreatedTime',
        data: {},
        id: 'mockNewUserId',
        name: 'mockName',
        name_username_vector: 'mockNameUsernameVector',
        username: 'mockUsername',
      }
      const mockPrivateUserRow = {
        data: {},
        id: 'mockPrivateUserId',
      }

      const mockNewProfileRow = {
        id: 'mockProfileId',
        user_id: 'mockUserId',
      }

      ;(sharedAnalytics.getIp as jest.Mock).mockReturnValue(mockIp)
      ;(usernameUtils.cleanDisplayName as jest.Mock).mockReturnValue('mockName')
      ;(firebaseUtils.getBucket as jest.Mock).mockReturnValue(mockBucket)
      ;(avatarHelpers.generateAvatarUrl as jest.Mock).mockResolvedValue(mockAvatarUrl)
      ;(validateUsernameModule.validateUsername as jest.Mock).mockResolvedValue({valid: true})
      ;(parsePhotos.removePinnedUrlFromPhotoUrls as jest.Mock).mockReturnValue(mockProps.profile)
      ;(mockPg.tx as jest.Mock).mockImplementation(async (cb: any) => {
        const mockTx = {
          oneOrNone: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(null),
          one: jest.fn(),
          manyOrNone: jest.fn().mockResolvedValue([]),
        }
        return cb(mockTx)
      })
      ;(supabaseUtils.insert as jest.Mock)
        .mockResolvedValueOnce(mockNewUserRow)
        .mockResolvedValueOnce(mockPrivateUserRow)
        .mockResolvedValueOnce(mockNewProfileRow)
      ;(supabaseUsers.convertUser as jest.Mock).mockReturnValue(mockNewUserRow)
      ;(supabaseUsers.convertPrivateUser as jest.Mock).mockReturnValue(mockPrivateUserRow)

      const results: any = await createUserAndProfile(mockProps, mockAuth, mockReq)

      ;(sharedAnalytics.track as jest.Mock).mockResolvedValue(null)
      ;(emailHelpers.sendWelcomeEmail as jest.Mock).mockRejectedValue(new Error('Email failed'))
      const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})

      await results.continue()

      expect(errorSpy).toHaveBeenCalledWith('Failed to sendWelcomeEmail', expect.any(Error))
    })

    it('should continue without throwing if set last online time fails', async () => {
      const mockProps = {
        deviceToken: 'mockDeviceToken',
        username: 'mockUsername',
        name: 'mockName',
        link: {},
        profile: {
          city: 'mockCity',
          gender: 'mockGender',
          visibility: 'public' as 'public' | 'member',
        },
      }
      const mockAuth = {uid: '321'} as AuthedUser
      const mockReferer = {
        headers: {
          referer: 'mockReferer',
        },
      }
      const mockReq = {get: jest.fn().mockReturnValue(mockReferer)} as any
      const mockIp = 'mockIP'
      const mockBucket = {} as any
      const mockAvatarUrl = 'mockGeneratedAvatarUrl'
      const mockNewUserRow = {
        created_time: 'mockCreatedTime',
        data: {},
        id: 'mockNewUserId',
        name: 'mockName',
        name_username_vector: 'mockNameUsernameVector',
        username: 'mockUsername',
      }
      const mockPrivateUserRow = {
        data: {},
        id: 'mockPrivateUserId',
      }

      const mockNewProfileRow = {
        id: 'mockProfileId',
        user_id: 'mockUserId',
      }

      ;(sharedAnalytics.getIp as jest.Mock).mockReturnValue(mockIp)
      ;(usernameUtils.cleanDisplayName as jest.Mock).mockReturnValue('mockName')
      ;(firebaseUtils.getBucket as jest.Mock).mockReturnValue(mockBucket)
      ;(avatarHelpers.generateAvatarUrl as jest.Mock).mockResolvedValue(mockAvatarUrl)
      ;(validateUsernameModule.validateUsername as jest.Mock).mockResolvedValue({valid: true})
      ;(parsePhotos.removePinnedUrlFromPhotoUrls as jest.Mock).mockReturnValue(mockProps.profile)
      ;(mockPg.tx as jest.Mock).mockImplementation(async (cb: any) => {
        const mockTx = {
          oneOrNone: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(null),
          one: jest.fn(),
          manyOrNone: jest.fn().mockResolvedValue([]),
        }
        return cb(mockTx)
      })
      ;(supabaseUtils.insert as jest.Mock)
        .mockResolvedValueOnce(mockNewUserRow)
        .mockResolvedValueOnce(mockPrivateUserRow)
        .mockResolvedValueOnce(mockNewProfileRow)
      ;(supabaseUsers.convertUser as jest.Mock).mockReturnValue(mockNewUserRow)
      ;(supabaseUsers.convertPrivateUser as jest.Mock).mockReturnValue(mockPrivateUserRow)

      const results: any = await createUserAndProfile(mockProps, mockAuth, mockReq)

      ;(sharedAnalytics.track as jest.Mock).mockResolvedValue(null)
      ;(emailHelpers.sendWelcomeEmail as jest.Mock).mockResolvedValue(null)
      ;(apiSetLastTimeOnline.setLastOnlineTimeUser as jest.Mock).mockRejectedValue(
        new Error('Failed to set last online time'),
      )
      const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})

      await results.continue()

      expect(errorSpy).toHaveBeenCalledWith('Failed to set last online time', expect.any(Error))
    })

    it('should send milestone message when member count reaches milestone', async () => {
      Object.defineProperty(hostingConstants, 'IS_LOCAL', {
        value: false,
        writable: true,
      })
      const mockProps = {
        deviceToken: 'mockDeviceToken',
        username: 'mockUsername',
        name: 'mockName',
        link: {},
        profile: {
          city: 'mockCity',
          gender: 'mockGender',
          visibility: 'public' as 'public' | 'member',
        },
      }
      const mockAuth = {uid: '321'} as AuthedUser
      const mockReferer = {
        headers: {
          referer: 'mockReferer',
        },
      }
      const mockReq = {get: jest.fn().mockReturnValue(mockReferer)} as any
      const mockIp = 'mockIP'
      const mockBucket = {} as any
      const mockAvatarUrl = 'mockGeneratedAvatarUrl'
      const mockNewUserRow = {
        created_time: 'mockCreatedTime',
        data: {},
        id: 'mockNewUserId',
        name: 'mockName',
        name_username_vector: 'mockNameUsernameVector',
        username: 'mockUsername',
      }
      const mockPrivateUserRow = {
        data: {},
        id: 'mockPrivateUserId',
      }

      const mockNewProfileRow = {
        id: 'mockProfileId',
        user_id: 'mockUserId',
      }

      ;(sharedAnalytics.getIp as jest.Mock).mockReturnValue(mockIp)
      ;(usernameUtils.cleanDisplayName as jest.Mock).mockReturnValue('mockName')
      ;(firebaseUtils.getBucket as jest.Mock).mockReturnValue(mockBucket)
      ;(avatarHelpers.generateAvatarUrl as jest.Mock).mockResolvedValue(mockAvatarUrl)
      ;(validateUsernameModule.validateUsername as jest.Mock).mockResolvedValue({valid: true})
      ;(parsePhotos.removePinnedUrlFromPhotoUrls as jest.Mock).mockReturnValue(mockProps.profile)
      ;(mockPg.tx as jest.Mock).mockImplementation(async (cb: any) => {
        const mockTx = {
          oneOrNone: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(null),
          one: jest.fn(),
          manyOrNone: jest.fn().mockResolvedValue([]),
        }
        return cb(mockTx)
      })
      ;(supabaseUtils.insert as jest.Mock)
        .mockResolvedValueOnce(mockNewUserRow)
        .mockResolvedValueOnce(mockPrivateUserRow)
        .mockResolvedValueOnce(mockNewProfileRow)
      ;(supabaseUsers.convertUser as jest.Mock).mockReturnValue(mockNewUserRow)
      ;(supabaseUsers.convertPrivateUser as jest.Mock).mockReturnValue(mockPrivateUserRow)

      const results: any = await createUserAndProfile(mockProps, mockAuth, mockReq)

      ;(sharedAnalytics.track as jest.Mock).mockResolvedValue(null)
      ;(emailHelpers.sendWelcomeEmail as jest.Mock).mockResolvedValue(null)
      ;(apiSetLastTimeOnline.setLastOnlineTimeUser as jest.Mock).mockResolvedValue(null)
      ;(timeUtils.sleep as jest.Mock).mockResolvedValue(null)
      ;(sendDiscordMessage as jest.Mock).mockResolvedValue(null)
      // The count is the members' (`MEMBER_SQL` of /stats and the home page), not every profile row.
      const mockOneFn = jest.fn().mockResolvedValue({count: 100, includes_user: true})
      mockPg.one = mockOneFn

      await results.continue()

      expect(mockOneFn).toHaveBeenCalledTimes(1)
      const [sql, params] = mockOneFn.mock.calls[0]
      expect(sql).toContain('p.disabled is not true and not u.is_banned_from_posting')
      expect(params).toEqual({userId: mockAuth.uid})
      // The #members post of the new profile, and the milestone.
      expect(sendDiscordMessage).toHaveBeenCalledTimes(2)
      const milestone = (sendDiscordMessage as jest.Mock).mock.calls.find((c) => c[1] === 'general')
      expect(milestone?.[0]).toContain('There are now **100** of us on Compass')

      // A signup that is not a member itself (on hold: VPN, banned network) did not move the count,
      // so a count sitting on a milestone is not announced again.
      ;(sendDiscordMessage as jest.Mock).mockClear()
      mockOneFn.mockResolvedValue({count: 100, includes_user: false})
      await results.continue()
      expect(
        (sendDiscordMessage as jest.Mock).mock.calls.filter((c) => c[1] === 'general'),
      ).toHaveLength(0)

      // Between two milestones nothing is posted.
      ;(sendDiscordMessage as jest.Mock).mockClear()
      mockOneFn.mockResolvedValue({count: 101, includes_user: true})
      await results.continue()
      expect(
        (sendDiscordMessage as jest.Mock).mock.calls.filter((c) => c[1] === 'general'),
      ).toHaveLength(0)
    })
  })
})
