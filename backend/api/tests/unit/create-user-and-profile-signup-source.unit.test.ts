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
import {API} from 'common/api/schema'
import {MAX_SIGNUP_SOURCE_LENGTH} from 'common/signup-source'
import * as supabaseUsers from 'common/supabase/users'
import * as firebaseAdmin from 'firebase-admin'
import * as bannedNetworks from 'shared/moderation/banned-networks'
import * as vpnCheck from 'shared/moderation/vpn-check'
import * as supabaseInit from 'shared/supabase/init'
import * as supabaseUtils from 'shared/supabase/utils'
import * as sharedUtils from 'shared/utils'

/**
 * Where a new member came from, read by the browser on the page they landed on
 * (common/src/signup-source.ts): stored in `signup_sources`, in the transaction that creates the
 * account, never on the profile, and only the values that are there. Store builds from before it do
 * not send it.
 */
describe('createUserAndProfile, where they came from', () => {
  const auth = {uid: 'member1'} as AuthedUser
  const req = {get: jest.fn()} as any
  let tx: {oneOrNone: jest.Mock; none: jest.Mock}

  const signUp = (extra: Record<string, unknown>) =>
    createUserAndProfile(
      {username: 'nora', name: 'Nora', profile: {}, ...extra} as any,
      auth,
      req,
    ) as Promise<any>

  const inserts = (table: string) =>
    (supabaseUtils.insert as jest.Mock).mock.calls.filter(([, t]) => t === table)

  beforeEach(() => {
    jest.resetAllMocks()
    tx = {oneOrNone: jest.fn().mockResolvedValue(null), none: jest.fn()}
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
    ;(supabaseUsers.convertUser as jest.Mock).mockReturnValue({id: 'member1', username: 'nora'})
    ;(supabaseUsers.convertPrivateUser as jest.Mock).mockReturnValue({id: 'member1'})
  })

  it('stores the tags and the referring host in the transaction that creates the account', async () => {
    const result = await signUp({
      signupSource: {
        utmSource: 'eaforum',
        utmMedium: 'post',
        utmCampaign: 'december',
        utmContent: 'vegan-date',
        referringHost: 'forum.effectivealtruism.org',
      },
    })

    expect(result.result.user).toBeTruthy()
    expect(inserts('signup_sources')).toEqual([
      [
        tx,
        'signup_sources',
        {
          user_id: 'member1',
          utm_source: 'eaforum',
          utm_medium: 'post',
          utm_campaign: 'december',
          utm_content: 'vegan-date',
          referring_host: 'forum.effectivealtruism.org',
        },
      ],
    ])
    // Never on the profile, which other members read.
    const [[, , profileValues]] = inserts('profiles')
    expect(profileValues).not.toHaveProperty('signupSource')
    expect(JSON.stringify(profileValues)).not.toContain('eaforum')
    expect(JSON.stringify(profileValues)).not.toContain('effectivealtruism')
  })

  it('stores only the values that are there', async () => {
    await signUp({signupSource: {referringHost: 'reddit.com', utmSource: ''}})

    expect(inserts('signup_sources')).toEqual([
      [tx, 'signup_sources', {user_id: 'member1', referring_host: 'reddit.com'}],
    ])
  })

  it('stores no row when the source is empty', async () => {
    await signUp({signupSource: {}})
    await signUp({signupSource: {utmSource: '', referringHost: ''}})

    expect(inserts('signup_sources')).toEqual([])
    expect(inserts('profiles')).toHaveLength(2)
  })

  it('creates the account as before when the prop is absent (store builds that predate it)', async () => {
    const result = await signUp({})

    expect(result.result.user).toBeTruthy()
    expect(inserts('users')).toHaveLength(1)
    expect(inserts('profiles')).toHaveLength(1)
    expect(inserts('signup_sources')).toEqual([])
  })

  it('accepts the prop as optional in the schema, lowercases it, and refuses what it does not know', () => {
    const props = API['create-user-and-profile'].props
    // `visibility` is the one field the profile schema requires.
    const base = {username: 'nora', name: 'Nora', profile: {visibility: 'public'}}
    const max = 'x'.repeat(MAX_SIGNUP_SOURCE_LENGTH)

    expect(props.safeParse(base).success).toBe(true)
    expect(props.safeParse({...base, signupSource: {}}).success).toBe(true)
    expect(props.safeParse({...base, signupSource: {utmSource: max}}).success).toBe(true)
    expect(props.safeParse({...base, signupSource: {utmSource: max + 'x'}}).success).toBe(false)
    expect(props.safeParse({...base, signupSource: {landingPath: '/vegan'}}).success).toBe(false)

    const parsed = props.parse({
      ...base,
      signupSource: {utmSource: '  EAForum ', referringHost: 'Reddit.com'},
    })
    expect(parsed.signupSource).toEqual({utmSource: 'eaforum', referringHost: 'reddit.com'})
  })
})
