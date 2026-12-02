jest.mock('shared/supabase/init')

import {getNotifications} from 'api/get-notifications'
import {AuthedUser} from 'api/helpers/endpoint'
import {sqlMatch} from 'common/test-utils'
import * as supabaseInit from 'shared/supabase/init'

describe('getNotifications', () => {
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
    it('should send user notifications', async () => {
      const mockProps = {
        limit: 10,
        after: 2,
        locale: 'fr',
      }
      const mockAuth = {uid: '321'} as AuthedUser
      const mockReq = {} as any
      const mockNotifications = [] as any

      ;(mockPg.map as jest.Mock).mockResolvedValue(mockNotifications)

      const result = await getNotifications(mockProps, mockAuth, mockReq)

      expect(result).toEqual(mockNotifications)
      expect(mockPg.map).toBeCalledTimes(1)
      expect(mockPg.map).toBeCalledWith(
        sqlMatch(
          'from user_notifications un left join notification_templates nt on un.template_id = nt.id left join notification_template_translations ntt on nt.id = ntt.template_id and ntt.locale = $4',
        ),
        [mockAuth.uid, mockProps.limit, mockProps.after, mockProps.locale],
        expect.any(Function),
      )
    })

    it('fills in the words an app that does not know the reason shows', async () => {
      // A space notice as stored before it had a fallback: the client composed it from `reason`.
      const stored = {
        id: 'space-added-vegan-321',
        userId: '321',
        reason: 'space_added',
        createdTime: 1,
        isSeen: false,
        sourceType: 'space',
        sourceText: '',
        isSeenOnHref: '/vegan',
        data: {space: 'vegan', paths: []},
      }
      ;(mockPg.map as jest.Mock).mockResolvedValue([stored])

      const [result] = (await getNotifications(
        {limit: 10, locale: 'en'} as any,
        {uid: '321'} as AuthedUser,
        {} as any,
      )) as any[]

      expect(result).toMatchObject({
        ...stored,
        title: 'Vegan space',
        sourceText: expect.stringMatching(/^You're now in the Vegan space/),
        sourceSlug: '/vegan',
      })
    })
  })
})
