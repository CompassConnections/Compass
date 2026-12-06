jest.mock('shared/supabase/init')
jest.mock('shared/supabase/users')
jest.mock('shared/utils')
jest.mock('firebase-admin', () => ({
  auth: jest.fn(),
}))

import {AuthedUser} from 'api/helpers/endpoint'
import {syncEmail} from 'api/sync-email'
import * as firebaseAdmin from 'firebase-admin'
import * as supabaseInit from 'shared/supabase/init'
import * as supabaseUsers from 'shared/supabase/users'
import * as sharedUtils from 'shared/utils'

describe('syncEmail', () => {
  const mockPg = {} as any
  const mockAuth = {uid: '321'} as AuthedUser
  const mockReq = {} as any
  let getUser: jest.Mock

  beforeEach(() => {
    jest.resetAllMocks()
    ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(mockPg)
    getUser = jest.fn().mockResolvedValue({uid: '321', email: 'new@compassmeet.com'})
    ;(firebaseAdmin.auth as unknown as jest.Mock).mockReturnValue({getUser})
  })

  it('writes the Firebase address when the stored one differs', async () => {
    ;(sharedUtils.getPrivateUser as jest.Mock).mockResolvedValue({
      id: '321',
      email: 'old@compassmeet.com',
    })

    await syncEmail({}, mockAuth, mockReq)

    expect(getUser).toBeCalledWith('321')
    expect(supabaseUsers.updatePrivateUser).toBeCalledTimes(1)
    expect(supabaseUsers.updatePrivateUser).toBeCalledWith(mockPg, '321', {
      email: 'new@compassmeet.com',
    })
  })

  it('takes the address from Firebase, not from the request', async () => {
    ;(sharedUtils.getPrivateUser as jest.Mock).mockResolvedValue({
      id: '321',
      email: 'old@compassmeet.com',
    })

    await syncEmail({email: 'someone-else@compassmeet.com'} as any, mockAuth, mockReq)

    expect(supabaseUsers.updatePrivateUser).toBeCalledWith(mockPg, '321', {
      email: 'new@compassmeet.com',
    })
  })

  it('writes nothing when the stored address is already the Firebase one', async () => {
    ;(sharedUtils.getPrivateUser as jest.Mock).mockResolvedValue({
      id: '321',
      email: 'new@compassmeet.com',
    })

    await syncEmail({}, mockAuth, mockReq)

    expect(supabaseUsers.updatePrivateUser).not.toBeCalled()
  })

  it('refuses a login with no email', async () => {
    getUser.mockResolvedValue({uid: '321'})

    await expect(syncEmail({}, mockAuth, mockReq)).rejects.toMatchObject({code: 400})
    expect(supabaseUsers.updatePrivateUser).not.toBeCalled()
  })

  it('answers 404 for a login that never became an account', async () => {
    ;(sharedUtils.getPrivateUser as jest.Mock).mockResolvedValue(null)

    await expect(syncEmail({}, mockAuth, mockReq)).rejects.toMatchObject({code: 404})
    expect(supabaseUsers.updatePrivateUser).not.toBeCalled()
  })
})
