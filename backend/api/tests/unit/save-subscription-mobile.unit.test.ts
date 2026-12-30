import {AuthedUser} from 'api/helpers/endpoint'
import {saveSubscriptionMobile} from 'api/save-subscription-mobile'
import {sqlMatch} from 'common/test-utils'
import * as supabaseInit from 'shared/supabase/init'

jest.mock('shared/supabase/init')

describe('saveSubscriptionMobile', () => {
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
    it('should return success after saving the subscription', async () => {
      const mockBody = {token: 'mockToken'}
      const mockAuth = {uid: '321'} as AuthedUser
      const mockReq = {} as any

      ;(mockPg.none as jest.Mock).mockResolvedValue(null)

      const result = await saveSubscriptionMobile(mockBody, mockAuth, mockReq)

      expect(result.success).toBeTruthy()
      expect(mockPg.none).toBeCalledTimes(1)
      expect(mockPg.none).toBeCalledWith(
        sqlMatch(
          'insert into push_subscriptions_mobile(token, platform, user_id, renders_message_notifications)',
        ),
        [mockBody.token, 'android', mockAuth.uid, false],
      )
    })

    // The platform used to be hardcoded to 'android', so an iPhone's token was filed as Android.
    // Push still worked — both platforms go through FCM — but every per-platform query was wrong.
    it('records the platform the client reports', async () => {
      const mockAuth = {uid: '321'} as AuthedUser
      ;(mockPg.none as jest.Mock).mockResolvedValue(null)

      await saveSubscriptionMobile({token: 'iosToken', platform: 'ios'}, mockAuth, {} as any)

      expect(mockPg.none).toBeCalledWith(expect.anything(), [
        'iosToken',
        'ios',
        mockAuth.uid,
        false,
      ])
    })

    // The token used to be reassigned to whoever sent it, which let anyone holding another member's
    // token redirect their notifications.
    it('never reassigns a token owned by another member', async () => {
      const mockAuth = {uid: '321'} as AuthedUser
      ;(mockPg.none as jest.Mock).mockResolvedValue(null)

      await saveSubscriptionMobile({token: 'someToken'}, mockAuth, {} as any)

      const sql = (mockPg.none as jest.Mock).mock.calls[0][0] as string
      expect(sql).not.toMatch(/set[^]*user_id\s*=[^]*where/)
      expect(sql).toMatch(/where push_subscriptions_mobile\.user_id = excluded\.user_id/)
    })

    // Android builds shipped before iOS existed send only a token.
    it('defaults to android when the client does not say, for builds that predate the field', async () => {
      const mockAuth = {uid: '321'} as AuthedUser
      ;(mockPg.none as jest.Mock).mockResolvedValue(null)

      await saveSubscriptionMobile({token: 'oldToken'}, mockAuth, {} as any)

      expect(mockPg.none).toBeCalledWith(expect.anything(), [
        'oldToken',
        'android',
        mockAuth.uid,
        false,
      ])
    })
  })
  // Android builds whose own service draws message notifications say so, and get message pushes
  // as data-only FCM messages. Older builds, which would show nothing for those, do not.
  describe('rendersMessageNotifications', () => {
    it('stores the flag the client sends', async () => {
      const mockAuth = {uid: '321'} as AuthedUser
      ;(mockPg.none as jest.Mock).mockResolvedValue(null)

      await saveSubscriptionMobile(
        {token: 'newToken', platform: 'android', rendersMessageNotifications: true},
        mockAuth,
        {} as any,
      )

      expect(mockPg.none).toBeCalledWith(expect.anything(), [
        'newToken',
        'android',
        mockAuth.uid,
        true,
      ])
    })

    // Sent on every launch: an app updated in place keeps its token, so the existing row must flip.
    it('updates the flag of a token already saved', async () => {
      const mockAuth = {uid: '321'} as AuthedUser
      ;(mockPg.none as jest.Mock).mockResolvedValue(null)

      await saveSubscriptionMobile(
        {token: 'sameToken', rendersMessageNotifications: true},
        mockAuth,
        {} as any,
      )

      const sql = (mockPg.none as jest.Mock).mock.calls[0][0] as string
      expect(sql).toMatch(
        /do update set[^]*renders_message_notifications\s*=\s*excluded\.renders_message_notifications/,
      )
    })
  })

  describe('when an error occurs', () => {
    it('should throw if token is invalid', async () => {
      const mockBody = {} as any
      const mockAuth = {uid: '321'} as AuthedUser
      const mockReq = {} as any

      await expect(saveSubscriptionMobile(mockBody, mockAuth, mockReq)).rejects.toThrow(
        'Invalid subscription object',
      )
    })

    it('should throw if unable to save subscription', async () => {
      const mockBody = {token: 'mockToken'}
      const mockAuth = {uid: '321'} as AuthedUser
      const mockReq = {} as any

      ;(mockPg.none as jest.Mock).mockRejectedValue(new Error('Saving error'))
      const _errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {})

      await expect(saveSubscriptionMobile(mockBody, mockAuth, mockReq)).rejects.toThrow(
        'Failed to save subscription',
      )
      // expect(errorSpy).toBeCalledTimes(1);
      // expect(errorSpy).toBeCalledWith(
      //     expect.stringContaining('Error saving subscription'),
      //     expect.any(Error)
      // );
    })
  })
})
