jest.mock('shared/supabase/init')
jest.mock('shared/utils')
jest.mock('shared/helpers/auth')

import {getPrivateUserAdmin} from 'api/get-private-user-admin'
import * as authHelpers from 'shared/helpers/auth'
import * as supabaseInit from 'shared/supabase/init'
import * as sharedUtils from 'shared/utils'

// "Private info" in the "…" menu of a profile: the private user, and how the member arrived
// (common/src/signup-source.ts).
describe('getPrivateUserAdmin', () => {
  const auth = {uid: 'admin1'} as any
  const req = {} as any
  const pg = {oneOrNone: jest.fn()}
  const privateUser = {id: 'member1', email: 'nora@example.com'}

  const noOrigin = {
    utm_source: null,
    utm_medium: null,
    utm_campaign: null,
    referring_host: null,
    referred_by_username: null,
    referrer_username: null,
    referrer_name: null,
    heard_about: null,
  }

  beforeEach(() => {
    jest.resetAllMocks()
    ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(pg)
    ;(sharedUtils.getPrivateUser as jest.Mock).mockResolvedValue(privateUser)
    pg.oneOrNone.mockResolvedValue(noOrigin)
  })

  it('refuses anyone who is not an admin, before reading anything', async () => {
    ;(authHelpers.throwErrorIfNotAdmin as jest.Mock).mockRejectedValue(new Error('Not an admin'))

    await expect(getPrivateUserAdmin({userId: 'member1'}, auth, req)).rejects.toThrow(
      'Not an admin',
    )
    expect(sharedUtils.getPrivateUser).not.toHaveBeenCalled()
    expect(pg.oneOrNone).not.toHaveBeenCalled()
  })

  it('returns the link, the referrer and the sign-up answer with the private user', async () => {
    pg.oneOrNone.mockResolvedValue({
      utm_source: 'eaforum',
      utm_medium: 'post',
      utm_campaign: 'launch',
      referring_host: 'forum.effectivealtruism.org',
      referred_by_username: 'old-nora',
      referrer_username: 'nora',
      referrer_name: 'Nora',
      heard_about: 'A friend sent me the EA Forum post',
    })

    const result = (await getPrivateUserAdmin({userId: 'member1'}, auth, req)) as any

    expect(result).toEqual({
      privateUser,
      signupOrigin: {
        utmSource: 'eaforum',
        utmMedium: 'post',
        utmCampaign: 'launch',
        referringHost: 'forum.effectivealtruism.org',
        referredByUsername: 'old-nora',
        referrer: {username: 'nora', name: 'Nora'},
        heardAbout: 'A friend sent me the EA Forum post',
      },
    })
    const [sql, values] = pg.oneOrNone.mock.calls[0]
    expect(values).toEqual({userId: 'member1'})
    // Only the answer given at sign-up, not a place suggested later on /referrals.
    expect(sql).toContain(`ps.source = 'signup'`)
    // The member pinned at sign-up, not whoever holds that username today.
    expect(sql).toContain('r.id = p.referred_by_user_id')
  })

  it('gives nulls for a member who typed the address and answered nothing', async () => {
    const result = (await getPrivateUserAdmin({userId: 'member1'}, auth, req)) as any

    expect(result.signupOrigin).toEqual({
      utmSource: null,
      utmMedium: null,
      utmCampaign: null,
      referringHost: null,
      referredByUsername: null,
      referrer: null,
      heardAbout: null,
    })
  })

  it('keeps the name from the link when it matched no member', async () => {
    pg.oneOrNone.mockResolvedValue({...noOrigin, referred_by_username: 'nobody'})

    const result = (await getPrivateUserAdmin({userId: 'member1'}, auth, req)) as any

    expect(result.signupOrigin).toMatchObject({referredByUsername: 'nobody', referrer: null})
  })

  it('returns no origin when there is no such member', async () => {
    ;(sharedUtils.getPrivateUser as jest.Mock).mockResolvedValue(null)
    pg.oneOrNone.mockResolvedValue(null)

    const result = await getPrivateUserAdmin({userId: 'gone'}, auth, req)

    expect(result).toEqual({privateUser: null, signupOrigin: null})
  })
})
