import {getCompatibleProfiles, getCompatibleProfilesHandler} from 'api/compatible-profiles'
import {AuthedUser} from 'api/helpers/endpoint'
import {ENV_CONFIG} from 'common/envs/constants'
import * as supabaseInit from 'shared/supabase/init'

// `createSupabaseDirectClient` is spied on rather than the module mocked: the query is assembled by
// the SQL builder, which formats its parameters with the real `pgp`.
const ADMIN = ENV_CONFIG.adminIds[0]

describe('getCompatibleProfilesHandler', () => {
  let mockPg = {} as any
  beforeEach(() => {
    mockPg = {map: jest.fn().mockResolvedValue([])}
    jest.spyOn(supabaseInit, 'createSupabaseDirectClient').mockReturnValue(mockPg)
  })
  afterEach(() => {
    jest.restoreAllMocks()
  })

  const ask = (userId: string, uid: string) =>
    getCompatibleProfilesHandler({userId}, {uid} as AuthedUser, {} as any) as Promise<any>

  it("returns no scores for another member's id, and reads nothing", async () => {
    const result = await ask('them', 'me')

    expect(result).toEqual({status: 'success', profileCompatibilityScores: {}})
    expect(mockPg.map).not.toBeCalled()
    expect(supabaseInit.createSupabaseDirectClient).not.toBeCalled()
  })

  it("reads the caller's own scores, without the accounts they cannot see", async () => {
    mockPg.map.mockResolvedValue([['abc', {score: 0.69}]])

    const result = await ask('me', 'me')

    expect(result.profileCompatibilityScores).toEqual({abc: {score: 0.69}})
    expect(mockPg.map).toBeCalledTimes(1)
    const [sql] = mockPg.map.mock.calls[0]
    expect(sql).toContain(`cs.user_id_1 = 'me' or cs.user_id_2 = 'me'`)
    // Paused, banned and demo accounts.
    expect(sql).toContain('p.disabled is not true')
    expect(sql).toContain('not u.is_banned_from_posting')
    expect(sql).toContain('not u.is_demo')
    // A block, in each direction, from `user_blocks`.
    expect(sql).toContain('not exists (')
    expect(sql).toContain(`(ub.blocker_id = 'me' and ub.blocked_id = u.id)`)
    expect(sql).toContain(`(ub.blocker_id = u.id and ub.blocked_id = 'me')`)
  })

  it('reads any member for an administrator, with nobody left out', async () => {
    await ask('them', ADMIN)

    expect(mockPg.map).toBeCalledTimes(1)
    const [sql] = mockPg.map.mock.calls[0]
    expect(sql).toContain(`cs.user_id_1 = 'them' or cs.user_id_2 = 'them'`)
    expect(sql).not.toContain('is_banned_from_posting')
    expect(sql).not.toContain('is_demo')
    expect(sql).not.toContain('disabled')
    expect(sql).not.toContain('user_blocks')
  })

  it("leaves nobody out of an administrator's own scores either", async () => {
    await ask(ADMIN, ADMIN)

    const [sql] = mockPg.map.mock.calls[0]
    expect(sql).not.toContain('user_blocks')
    expect(sql).not.toContain('is_demo')
  })
})

describe('getCompatibleProfiles', () => {
  let mockPg = {} as any
  beforeEach(() => {
    mockPg = {
      map: jest.fn().mockResolvedValue([]),
    }
    jest.spyOn(supabaseInit, 'createSupabaseDirectClient').mockReturnValue(mockPg)
  })
  afterEach(() => {
    jest.restoreAllMocks()
  })

  describe('when given valid input', () => {
    it('should successfully get compatible profiles', async () => {
      const mockProps = '123'
      const mockScores = ['abc', {score: 0.69}]
      const mockScoresFromEntries = {abc: {score: 0.69}}

      ;(mockPg.map as jest.Mock).mockResolvedValue([mockScores])

      const results = await getCompatibleProfiles(mockProps)
      const [sql, param, fn] = mockPg.map.mock.calls[0]

      expect(results.status).toEqual('success')
      expect(results.profileCompatibilityScores).toEqual(mockScoresFromEntries)
      expect(mockPg.map).toBeCalledTimes(1)
      expect(sql).toContain('select cs.*')
      expect(sql).toContain('from compatibility_scores cs')
      // The member's id is formatted into the query by the SQL builder, never concatenated.
      expect(sql).toContain(`'123'`)
      expect(param).toStrictEqual([])
      expect(fn).toEqual(expect.any(Function))
    })

    it('filters by default, so a caller that forgets the option does not read past the rules', async () => {
      await getCompatibleProfiles('123')

      const [sql] = mockPg.map.mock.calls[0]
      expect(sql).toContain('join users u on u.id = case when cs.user_id_1')
      expect(sql).toContain('join profiles p on p.user_id = u.id')
      expect(sql).toContain('not u.is_demo')
      expect(sql).toContain('user_blocks')
    })

    it('escapes an id that carries a quote', async () => {
      await getCompatibleProfiles(`x' or true --`)

      const [sql] = mockPg.map.mock.calls[0]
      expect(sql).toContain(`'x'' or true --'`)
    })

    it('maps a stored row to the score its counterpart is keyed by', async () => {
      await getCompatibleProfiles('me')
      const [, , toEntry] = mockPg.map.mock.calls[0]

      expect(
        toEntry({
          user_id_1: 'a',
          user_id_2: 'me',
          score: 0.8,
          score_low: 0.7,
          score_high: 0.9,
          shared_answers: 12,
          prompt_score: 0.6,
          prompt_score_low: null,
          prompt_score_high: null,
        }),
      ).toEqual([
        'a',
        {
          score: 0.8,
          low: 0.7,
          high: 0.9,
          sharedAnswers: 12,
          confidence: 'medium',
          prompt: {score: 0.6, low: undefined, high: undefined},
        },
      ])
      expect(
        toEntry({user_id_1: 'me', user_id_2: 'b', score: 0.5, shared_answers: null})[1],
      ).toEqual({
        score: 0.5,
        low: undefined,
        high: undefined,
        sharedAnswers: undefined,
        confidence: 'low',
        prompt: undefined,
      })
    })
  })
})
