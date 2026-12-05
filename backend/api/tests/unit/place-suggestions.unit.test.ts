jest.mock('common/discord/core')
jest.mock('shared/supabase/init')
jest.mock('shared/supabase/utils')
jest.mock('shared/utils')
jest.mock('shared/helpers/auth')

import {createPlaceSuggestion} from 'api/create-place-suggestion'
import {getPlaceSuggestions} from 'api/get-place-suggestions'
import {API} from 'common/api/schema'
import {sendDiscordMessage} from 'common/discord/core'
import {MAX_PLACE_LENGTH, MAX_PLACE_NOTE_LENGTH} from 'common/place-suggestions'
import * as authHelpers from 'shared/helpers/auth'
import * as supabaseInit from 'shared/supabase/init'
import * as supabaseUtils from 'shared/supabase/utils'
import * as sharedUtils from 'shared/utils'

// "Know a place where Compass would fit?" on /referrals, and the admin list at /admin/places
// (common/src/place-suggestions.ts).
describe('createPlaceSuggestion', () => {
  const auth = {uid: 'member1'} as any
  const req = {} as any
  const pg = {}

  beforeEach(() => {
    jest.resetAllMocks()
    ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(pg)
    ;(supabaseUtils.insert as jest.Mock).mockResolvedValue({id: 1})
    ;(sharedUtils.getUser as jest.Mock).mockResolvedValue({name: 'Nora', username: 'nora'})
  })

  it('stores the place and note for the signed-in member, from /referrals', async () => {
    const result = await createPlaceSuggestion(
      {place: ' r/EffectiveAltruism ', note: ' Promotion allowed on Fridays. '},
      auth,
      req,
    )

    expect(result).toEqual({success: true})
    expect(supabaseUtils.insert).toHaveBeenCalledWith(pg, 'place_suggestions', {
      user_id: 'member1',
      source: 'referrals',
      place: 'r/EffectiveAltruism',
      note: 'Promotion allowed on Fridays.',
    })
  })

  it('stores no note when none, or only spaces, was written', async () => {
    await createPlaceSuggestion({place: 'A newsletter'}, auth, req)
    await createPlaceSuggestion({place: 'A newsletter', note: '   '}, auth, req)

    const notes = (supabaseUtils.insert as jest.Mock).mock.calls.map(([, , values]) => values.note)
    expect(notes).toEqual([null, null])
  })

  it('posts the place, the note and the member to the contact channel', async () => {
    await createPlaceSuggestion(
      {place: 'r/EffectiveAltruism', note: 'Promotion allowed on Fridays.'},
      auth,
      req,
    )

    expect(sendDiscordMessage).toHaveBeenCalledTimes(1)
    const [message, channel] = (sendDiscordMessage as jest.Mock).mock.calls[0]
    expect(channel).toBe('contact')
    expect(message).toContain('Nora')
    expect(message).toContain('/nora')
    expect(message).toContain('r/EffectiveAltruism')
    expect(message).toContain('Promotion allowed on Fridays.')
    expect(message).toContain('/admin/places')
  })

  it('posts no note line when there is no note', async () => {
    await createPlaceSuggestion({place: 'A newsletter'}, auth, req)

    const [message] = (sendDiscordMessage as jest.Mock).mock.calls[0]
    expect(message).toContain('A newsletter')
    expect(message).not.toContain('Anything we should know?')
  })

  it('stores the suggestion even when the post fails', async () => {
    ;(sendDiscordMessage as jest.Mock).mockRejectedValue(new Error('Discord is down'))

    await expect(createPlaceSuggestion({place: 'A forum'}, auth, req)).resolves.toEqual({
      success: true,
    })
    expect(supabaseUtils.insert).toHaveBeenCalledTimes(1)
  })

  it('requires a place, caps both fields, and takes no user id from the body', () => {
    const props = API['create-place-suggestion'].props

    expect(props.safeParse({place: 'A forum'}).success).toBe(true)
    expect(props.safeParse({place: '   '}).success).toBe(false)
    expect(props.safeParse({}).success).toBe(false)
    expect(props.safeParse({place: 'x'.repeat(MAX_PLACE_LENGTH + 1)}).success).toBe(false)
    expect(
      props.safeParse({place: 'A forum', note: 'x'.repeat(MAX_PLACE_NOTE_LENGTH + 1)}).success,
    ).toBe(false)
    expect(props.safeParse({place: 'A forum', userId: 'someone-else'}).success).toBe(false)
    expect(API['create-place-suggestion'].authed).toBe(true)
    expect(API['create-place-suggestion'].rateLimited).toBe(true)
  })
})

describe('getPlaceSuggestions', () => {
  let pg: {manyOrNone: jest.Mock; one: jest.Mock}
  const auth = {uid: 'admin'} as any
  const req = {} as any

  const base = {
    id: '7',
    created_time: new Date('2026-12-05T10:00:00Z'),
    source: 'signup' as const,
    place: 'A friend',
    note: null,
    user_id: 'u1',
    name: 'Bo',
    username: 'bo',
    avatar_url: 'https://x/a.png',
  }

  beforeEach(() => {
    jest.resetAllMocks()
    pg = {
      manyOrNone: jest.fn().mockResolvedValue([]),
      one: jest.fn().mockResolvedValue({total: 0}),
    }
    ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(pg)
    ;(authHelpers.throwErrorIfNotAdmin as jest.Mock).mockResolvedValue(undefined)
  })

  it('refuses anyone who is not an admin, before reading anything', async () => {
    ;(authHelpers.throwErrorIfNotAdmin as jest.Mock).mockRejectedValue(new Error('forbidden'))

    await expect(getPlaceSuggestions({}, auth, req)).rejects.toThrow('forbidden')
    expect(authHelpers.throwErrorIfNotAdmin).toHaveBeenCalledWith('admin')
    expect(pg.manyOrNone).not.toHaveBeenCalled()
    expect(pg.one).not.toHaveBeenCalled()
  })

  it('returns each answer with its member, newest first as the query orders them', async () => {
    pg.manyOrNone.mockResolvedValue([
      {...base, id: '8', source: 'referrals', place: 'r/vegan', note: 'Mods allow it'},
      base,
    ])
    pg.one.mockResolvedValue({total: 2})

    const result = await getPlaceSuggestions({}, auth, req)

    expect(result).toEqual({
      suggestions: [
        {
          id: 8,
          createdTime: base.created_time.valueOf(),
          source: 'referrals',
          place: 'r/vegan',
          note: 'Mods allow it',
          member: {id: 'u1', name: 'Bo', username: 'bo', avatarUrl: 'https://x/a.png'},
        },
        {
          id: 7,
          createdTime: base.created_time.valueOf(),
          source: 'signup',
          place: 'A friend',
          note: null,
          member: {id: 'u1', name: 'Bo', username: 'bo', avatarUrl: 'https://x/a.png'},
        },
      ],
      total: 2,
    })
    expect(pg.manyOrNone.mock.calls[0][0]).toMatch(/order by s\.created_time desc/)
  })

  it('passes the limit as a parameter, 100 by default', async () => {
    await getPlaceSuggestions({}, auth, req)
    await getPlaceSuggestions({limit: 300}, auth, req)

    expect(pg.manyOrNone.mock.calls.map(([, params]) => params)).toEqual([
      {limit: 100},
      {limit: 300},
    ])
  })

  it('shows no member for a row whose user is gone', async () => {
    pg.manyOrNone.mockResolvedValue([{...base, name: null, username: null, avatar_url: null}])

    const {suggestions} = (await getPlaceSuggestions({}, auth, req)) as any
    expect(suggestions[0].member).toBeNull()
  })
})
