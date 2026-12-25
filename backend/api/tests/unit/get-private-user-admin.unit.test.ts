jest.mock('shared/supabase/init')
jest.mock('shared/supabase/blocks')
jest.mock('shared/utils')
jest.mock('shared/helpers/auth')
jest.mock('shared/moderation/ip-lookup')

import {getPrivateUserAdmin} from 'api/get-private-user-admin'
import * as authHelpers from 'shared/helpers/auth'
import * as ipLookupModule from 'shared/moderation/ip-lookup'
import * as blocks from 'shared/supabase/blocks'
import * as supabaseInit from 'shared/supabase/init'
import * as sharedUtils from 'shared/utils'

// "Private info" in the "…" menu of a profile: the private user, how the member arrived
// (common/src/signup-source.ts), and what a lookup says of the address they signed up from
// (common/src/ip-lookup.ts).
describe('getPrivateUserAdmin', () => {
  const auth = {uid: 'admin1'} as any
  const req = {} as any
  const pg = {oneOrNone: jest.fn()}
  const privateUser = {id: 'member1', email: 'nora@example.com', initialIpAddress: '50.145.54.26'}
  // Who the member blocked and who blocked them, read from `user_blocks` and not from the record.
  const blockLists = {blockedUserIds: ['member2'], blockedByUserIds: ['member3', 'member4']}
  const cupertino = {
    city: 'Cupertino',
    region: 'California',
    country: 'United States',
    latitude: 37.323,
    longitude: -122.0322,
    asn: 'AS7922',
    provider: 'Comcast Cable Communications, LLC',
    networkType: 'Residential',
    services: [],
    operator: null,
    risk: 0,
  }

  const noOrigin = {
    utm_source: null,
    utm_medium: null,
    utm_campaign: null,
    utm_content: null,
    referring_host: null,
    referred_by_username: null,
    referrer_username: null,
    referrer_name: null,
    heard_about: null,
    heard_about_channel: null,
    heard_about_post: null,
    city: null,
    region_code: null,
    country: null,
    city_latitude: null,
    city_longitude: null,
  }

  beforeEach(() => {
    jest.resetAllMocks()
    ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(pg)
    ;(sharedUtils.getPrivateUser as jest.Mock).mockResolvedValue(privateUser)
    ;(blocks.getBlockLists as jest.Mock).mockResolvedValue(blockLists)
    pg.oneOrNone.mockResolvedValue(noOrigin)
    ;(ipLookupModule.lookupIp as jest.Mock).mockResolvedValue(null)
    ;(ipLookupModule.greatCircleKm as jest.Mock).mockImplementation(
      jest.requireActual('shared/moderation/ip-lookup').greatCircleKm,
    )
  })

  it('refuses anyone who is not an admin, before reading anything', async () => {
    ;(authHelpers.throwErrorIfNotAdmin as jest.Mock).mockRejectedValue(new Error('Not an admin'))

    await expect(getPrivateUserAdmin({userId: 'member1'}, auth, req)).rejects.toThrow(
      'Not an admin',
    )
    expect(sharedUtils.getPrivateUser).not.toHaveBeenCalled()
    expect(pg.oneOrNone).not.toHaveBeenCalled()
    // Nor is the member's address sent anywhere.
    expect(ipLookupModule.lookupIp).not.toHaveBeenCalled()
  })

  it('returns the link, the referrer and the sign-up answer with the private user', async () => {
    pg.oneOrNone.mockResolvedValue({
      utm_source: 'eaforum',
      utm_medium: 'post',
      utm_campaign: 'launch',
      utm_content: 'vegan-date',
      referring_host: 'forum.effectivealtruism.org',
      referred_by_username: 'old-nora',
      referrer_username: 'nora',
      referrer_name: 'Nora',
      heard_about: 'Vegan Date',
      heard_about_channel: 'facebook',
      heard_about_post: 'the post about long profiles',
    })

    const result = (await getPrivateUserAdmin({userId: 'member1'}, auth, req)) as any

    expect(result).toEqual({
      ipLookup: null,
      statedLocation: null,
      privateUser: {...privateUser, ...blockLists},
      signupOrigin: {
        utmSource: 'eaforum',
        utmMedium: 'post',
        utmCampaign: 'launch',
        utmContent: 'vegan-date',
        referringHost: 'forum.effectivealtruism.org',
        referredByUsername: 'old-nora',
        referrer: {username: 'nora', name: 'Nora'},
        heardAbout: 'Vegan Date',
        heardAboutChannel: 'facebook',
        heardAboutPost: 'the post about long profiles',
      },
    })
    const [sql, values] = pg.oneOrNone.mock.calls[0]
    expect(values).toEqual({userId: 'member1'})
    // Only the answer given at sign-up, not a place suggested later on /referrals.
    expect(sql).toContain(`h.source = 'signup'`)
    // The member pinned at sign-up, not whoever holds that username today.
    expect(sql).toContain('r.id = p.referred_by_user_id')
  })

  it('gives nulls for a member who typed the address and answered nothing', async () => {
    const result = (await getPrivateUserAdmin({userId: 'member1'}, auth, req)) as any

    expect(result.signupOrigin).toEqual({
      utmSource: null,
      utmMedium: null,
      utmCampaign: null,
      utmContent: null,
      referringHost: null,
      referredByUsername: null,
      referrer: null,
      heardAbout: null,
      heardAboutChannel: null,
      heardAboutPost: null,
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

    expect(result).toEqual({
      privateUser: null,
      signupOrigin: null,
      ipLookup: null,
      statedLocation: null,
    })
    expect(ipLookupModule.lookupIp).toHaveBeenCalledWith(undefined)
  })

  it('looks up the signup address and measures it against the city on the profile', async () => {
    ;(ipLookupModule.lookupIp as jest.Mock).mockResolvedValue(cupertino)
    pg.oneOrNone.mockResolvedValue({
      ...noOrigin,
      city: 'San Jose',
      region_code: 'CA',
      country: 'United States',
      city_latitude: 37.3382,
      city_longitude: -121.8863,
    })

    const result = (await getPrivateUserAdmin({userId: 'member1'}, auth, req)) as any

    expect(ipLookupModule.lookupIp).toHaveBeenCalledWith('50.145.54.26')
    expect(result.ipLookup).toEqual(cupertino)
    expect(result.statedLocation).toEqual({
      city: 'San Jose',
      regionCode: 'CA',
      country: 'United States',
      distanceKm: 13,
    })
  })

  it('returns the stated place without a distance when the lookup failed', async () => {
    pg.oneOrNone.mockResolvedValue({
      ...noOrigin,
      city: 'San Jose',
      region_code: 'CA',
      country: 'United States',
      city_latitude: 37.3382,
      city_longitude: -121.8863,
    })

    const result = (await getPrivateUserAdmin({userId: 'member1'}, auth, req)) as any

    expect(result.privateUser).toEqual({...privateUser, ...blockLists})
    expect(result.ipLookup).toBeNull()
    expect(result.statedLocation).toMatchObject({city: 'San Jose', distanceKm: null})
  })
})
