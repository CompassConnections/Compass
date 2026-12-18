jest.mock('shared/supabase/init')
jest.mock('shared/compatibility/compute-scores')
jest.mock('shared/supabase/utils')
jest.mock('common/supabase/users')
jest.mock('email/functions/helpers')
jest.mock('api/set-last-online-time')
jest.mock('api/update-options')
jest.mock('firebase-admin', () => ({
  auth: jest.fn(() => ({getUser: jest.fn()})),
}))
jest.mock('shared/utils')
jest.mock('shared/analytics')
jest.mock('shared/firebase-utils')
jest.mock('shared/helpers/generate-and-update-avatar-urls')
jest.mock('common/user-notification-preferences')
jest.mock('shared/monitoring/log')
jest.mock('shared/profiles/parse-photos')
jest.mock('common/discord/core')
jest.mock('common/util/time')
jest.mock('api/validate-username')
jest.mock('common/logger')
jest.mock('shared/moderation/vpn-check')
jest.mock('shared/moderation/banned-networks')
jest.mock('shared/supabase/users')
jest.mock('shared/spaces')

import {createUserAndProfile} from 'api/create-user-and-profile'
import {AuthedUser} from 'api/helpers/endpoint'
import * as validateUsernameModule from 'api/validate-username'
import * as supabaseUsers from 'common/supabase/users'
import * as emailHelpers from 'email/functions/helpers'
import * as firebaseAdmin from 'firebase-admin'
import * as bannedNetworks from 'shared/moderation/banned-networks'
import * as vpnCheck from 'shared/moderation/vpn-check'
import * as sharedSpaces from 'shared/spaces'
import * as supabaseInit from 'shared/supabase/init'
import * as supabaseUtils from 'shared/supabase/utils'
import * as sharedUtils from 'shared/utils'

/**
 * Spaces joined from a prompt in the ordinary sign-up form (`alsoJoin`, docs/spaces.md §7.2): the
 * membership is created with the account, each rule is checked, and who can find the member is not
 * touched.
 */
describe('createUserAndProfile, spaces chosen in the sign-up form', () => {
  const auth = {uid: 'member1'} as AuthedUser
  const req = {get: jest.fn()} as any
  const userRow = {id: 'member1', name: 'Nora', username: 'nora'}
  const privateUserRow = {id: 'member1', email: 'nora@example.org'}

  const signUp = (extra: Record<string, unknown>, diet: string[] = []) =>
    createUserAndProfile(
      {username: 'nora', name: 'Nora', profile: {diet}, ...extra} as any,
      auth,
      req,
    ) as Promise<any>

  const joined = () =>
    (sharedSpaces.upsertSpaceMember as jest.Mock).mock.calls.map(([, membership]) => membership)

  const profileInsert = () =>
    (supabaseUtils.insert as jest.Mock).mock.calls.find(([, table]) => table === 'profiles')[2]

  beforeEach(() => {
    jest.resetAllMocks()
    const tx = {oneOrNone: jest.fn().mockResolvedValue(null), none: jest.fn()}
    ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue({
      tx: (run: (t: typeof tx) => unknown) => run(tx),
      one: jest.fn().mockResolvedValue({count: 10}),
    })
    ;(firebaseAdmin.auth as jest.Mock).mockReturnValue({
      getUser: jest.fn().mockResolvedValue({email: 'nora@example.org'}),
    })
    ;(sharedUtils.getUserByUsername as jest.Mock).mockResolvedValue(false)
    ;(validateUsernameModule.validateUsername as jest.Mock).mockResolvedValue({valid: true})
    ;(vpnCheck.lookupVpnNetwork as jest.Mock).mockResolvedValue(null)
    ;(vpnCheck.isVpnTableComplete as jest.Mock).mockReturnValue(true)
    ;(bannedNetworks.findBannedNetwork as jest.Mock).mockResolvedValue(null)
    ;(supabaseUtils.insert as jest.Mock).mockImplementation(async (_tx, table) =>
      table === 'profiles' ? {id: 1, user_id: 'member1'} : {id: 'member1'},
    )
    ;(supabaseUsers.convertUser as jest.Mock).mockReturnValue(userRow)
    ;(supabaseUsers.convertPrivateUser as jest.Mock).mockReturnValue(privateUserRow)
  })

  it('joins the Vegan space for a vegan who ticked it, and leaves them findable by everyone', async () => {
    const results = await signUp({alsoJoin: [{slug: 'vegan'}]}, ['vegan'])

    expect(joined()).toEqual([{userId: 'member1', space: 'vegan', source: 'invited', paths: []}])
    expect(profileInsert().discoverable_outside_spaces).toBe(true)

    // Already in a space: the welcome email does not tell them Compass "also has spaces".
    await results.continue()
    expect(emailHelpers.sendWelcomeEmail).toBeCalledWith(userRow, privateUserRow, {
      mentionSpaces: false,
    })
  })

  it('joins nothing when the tick outlived the diet', async () => {
    await signUp({alsoJoin: [{slug: 'vegan'}]}, ['vegetarian'])

    expect(joined()).toEqual([])
  })

  it('joins the Impact space with the paths confirmed, and not without any', async () => {
    await signUp({alsoJoin: [{slug: 'impact', paths: ['giving', 'work']}]})
    expect(joined()).toEqual([
      {userId: 'member1', space: 'impact', source: 'invited', paths: ['work', 'giving']},
    ])
    ;(sharedSpaces.upsertSpaceMember as jest.Mock).mockClear()
    await signUp({alsoJoin: [{slug: 'impact', paths: []}]})
    expect(joined()).toEqual([])
  })

  it('does not join twice the space of the landing page the visitor came from', async () => {
    await signUp(
      {space: {slug: 'vegan', openToAll: false}, alsoJoin: [{slug: 'vegan'}, {slug: 'vegan'}]},
      ['vegan'],
    )

    expect(joined()).toEqual([
      expect.objectContaining({space: 'vegan', source: 'landing', onboardingOpenToAll: false}),
    ])
    expect(profileInsert().discoverable_outside_spaces).toBe(false)
  })

  it('tells an ordinary sign-up about the spaces in the welcome email', async () => {
    const results = await signUp({})

    expect(joined()).toEqual([])
    await results.continue()
    expect(emailHelpers.sendWelcomeEmail).toBeCalledWith(userRow, privateUserRow, {
      mentionSpaces: true,
    })
  })
})
