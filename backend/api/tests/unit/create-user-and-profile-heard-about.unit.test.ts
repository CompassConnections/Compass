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
import {MAX_PLACE_LENGTH} from 'common/place-suggestions'
import * as supabaseUsers from 'common/supabase/users'
import * as firebaseAdmin from 'firebase-admin'
import * as bannedNetworks from 'shared/moderation/banned-networks'
import * as vpnCheck from 'shared/moderation/vpn-check'
import * as supabaseInit from 'shared/supabase/init'
import * as supabaseUtils from 'shared/supabase/utils'
import * as sharedUtils from 'shared/utils'

/**
 * "Where did you hear about Compass?" on the name step of /signup (common/src/place-suggestions.ts):
 * stored in `place_suggestions`, in the transaction that creates the account, never on the profile,
 * and only when something was written. Store builds from before the question do not send it.
 */
describe('createUserAndProfile, where they heard about Compass', () => {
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

  it('stores the answer, trimmed, in the transaction that creates the account', async () => {
    const result = await signUp({heardAbout: '  r/vegan  '})

    expect(result.result.user).toBeTruthy()
    expect(inserts('place_suggestions')).toEqual([
      [tx, 'place_suggestions', {user_id: 'member1', source: 'signup', place: 'r/vegan'}],
    ])
    // Never on the profile, which other members read.
    const [[, , profileValues]] = inserts('profiles')
    expect(profileValues).not.toHaveProperty('heardAbout')
    expect(JSON.stringify(profileValues)).not.toContain('r/vegan')
  })

  it('stores the channel, the group and the post each in its own column', async () => {
    await signUp({
      heardAboutChannel: 'facebook',
      heardAbout: 'Vegan Date',
      heardAboutPost: 'https://www.facebook.com/groups/390503597684016/posts/1',
    })

    expect(inserts('place_suggestions')).toEqual([
      [
        tx,
        'place_suggestions',
        {
          user_id: 'member1',
          source: 'signup',
          channel: 'facebook',
          place: 'Vegan Date',
          note: 'https://www.facebook.com/groups/390503597684016/posts/1',
        },
      ],
    ])
  })

  it('names the channel as the place when no group was given', async () => {
    await signUp({heardAboutChannel: 'reddit'})

    expect(inserts('place_suggestions')).toEqual([
      [
        tx,
        'place_suggestions',
        {user_id: 'member1', source: 'signup', channel: 'reddit', place: 'Reddit'},
      ],
    ])
  })

  it('does not store a post that comes with no channel and no place', async () => {
    await signUp({heardAboutPost: 'some post'})

    expect(inserts('place_suggestions')).toEqual([])
  })

  it('stores nothing for an empty or whitespace-only answer', async () => {
    await signUp({heardAbout: ''})
    await signUp({heardAbout: '   '})

    expect(inserts('place_suggestions')).toEqual([])
    expect(inserts('profiles')).toHaveLength(2)
  })

  it('creates the account as before when the prop is absent (store builds that predate it)', async () => {
    const result = await signUp({})

    expect(result.result.user).toBeTruthy()
    expect(inserts('users')).toHaveLength(1)
    expect(inserts('profiles')).toHaveLength(1)
    expect(inserts('place_suggestions')).toEqual([])
  })

  it('accepts the prop as optional in the schema, and caps its length', () => {
    const props = API['create-user-and-profile'].props
    // `visibility` is the one field the profile schema requires.
    const base = {username: 'nora', name: 'Nora', profile: {visibility: 'public'}}

    expect(props.safeParse(base).success).toBe(true)
    expect(props.safeParse({...base, heardAbout: 'a newsletter'}).success).toBe(true)
    expect(props.safeParse({...base, heardAbout: 'x'.repeat(MAX_PLACE_LENGTH)}).success).toBe(true)
    expect(props.safeParse({...base, heardAbout: 'x'.repeat(MAX_PLACE_LENGTH + 1)}).success).toBe(
      false,
    )
    // The channel is one of the list, and the post is capped like a note.
    expect(props.safeParse({...base, heardAboutChannel: 'facebook'}).success).toBe(true)
    expect(props.safeParse({...base, heardAboutChannel: 'myspace'}).success).toBe(false)
    expect(props.safeParse({...base, heardAboutPost: 'x'.repeat(1001)}).success).toBe(false)
  })
})
