jest.mock('shared/supabase/init')
jest.mock('shared/utils')
jest.mock('shared/helpers/auth')

import {getBanStatus} from 'api/get-ban-status'
import * as authHelpers from 'shared/helpers/auth'
import * as sharedUtils from 'shared/utils'

// What the moderator's bar on a banned profile asks: the stored reason and the cause of a hold,
// which the profile does not carry (several causes share the reason `under_review`).
describe('getBanStatus', () => {
  const auth = {uid: 'mod1'} as any
  const req = {} as any
  const users: Record<string, any> = {}
  const privateUsers: Record<string, any> = {}

  beforeEach(() => {
    jest.resetAllMocks()
    for (const key of Object.keys(users)) delete users[key]
    for (const key of Object.keys(privateUsers)) delete privateUsers[key]
    ;(sharedUtils.getUser as jest.Mock).mockImplementation(async (id: string) => users[id] ?? null)
    ;(sharedUtils.getPrivateUser as jest.Mock).mockImplementation(
      async (id: string) => privateUsers[id] ?? null,
    )
  })

  it('is for staff: the check is made before anything is read', async () => {
    ;(authHelpers.throwErrorIfNotMod as jest.Mock).mockRejectedValue(new Error('forbidden'))
    await expect(getBanStatus({userId: 'member1'}, auth, req)).rejects.toThrow('forbidden')
    expect(authHelpers.throwErrorIfNotMod).toHaveBeenCalledWith('mod1')
    expect(sharedUtils.getPrivateUser).not.toHaveBeenCalled()
  })

  it('tells a signup from a VPN network apart from the other holds under review', async () => {
    users.member1 = {id: 'member1', isBannedFromPosting: true, banReason: 'under_review'}
    privateUsers.member1 = {id: 'member1', holdCause: 'signup_review'}
    expect(await getBanStatus({userId: 'member1'}, auth, req)).toEqual({
      banned: true,
      banReason: 'under_review',
      holdCause: 'signup_review',
      holdPlacedBy: null,
    })
  })

  it('names who asked for a photo verification', async () => {
    users.member1 = {id: 'member1', isBannedFromPosting: true, banReason: 'under_review'}
    users.mod2 = {id: 'mod2', name: 'Dana', username: 'dana'}
    privateUsers.member1 = {id: 'member1', holdCause: 'photo_verification', holdPlacedBy: 'mod2'}
    expect(await getBanStatus({userId: 'member1'}, auth, req)).toEqual({
      banned: true,
      banReason: 'under_review',
      holdCause: 'photo_verification',
      holdPlacedBy: {name: 'Dana', username: 'dana'},
    })
  })

  it('gives a permanent ban its reason and no cause', async () => {
    users.member1 = {id: 'member1', isBannedFromPosting: true, banReason: 'confirmed_abuse'}
    privateUsers.member1 = {id: 'member1'}
    expect(await getBanStatus({userId: 'member1'}, auth, req)).toEqual({
      banned: true,
      banReason: 'confirmed_abuse',
      holdCause: null,
      holdPlacedBy: null,
    })
  })

  it('says nothing of a cause left on an account that is not held, or of one it does not know', async () => {
    users.member1 = {id: 'member1', isBannedFromPosting: false, banReason: null}
    privateUsers.member1 = {id: 'member1', holdCause: 'signup_review'}
    expect(await getBanStatus({userId: 'member1'}, auth, req)).toEqual({
      banned: false,
      banReason: null,
      holdCause: null,
      holdPlacedBy: null,
    })

    users.member1 = {id: 'member1', isBannedFromPosting: true, banReason: 'under_review'}
    privateUsers.member1 = {id: 'member1', holdCause: 'something_newer'}
    expect(await getBanStatus({userId: 'member1'}, auth, req)).toMatchObject({holdCause: null})
  })

  it('answers 404 for no such member', async () => {
    await expect(getBanStatus({userId: 'nobody'}, auth, req)).rejects.toMatchObject({code: 404})
  })
})
