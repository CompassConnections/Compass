// What /stats counts as a member, and that every count of people goes through that one definition.
// The queries are checked as SQL here; tests/integration/complex-queries.integration.test.ts runs them.
const mockPg = {one: jest.fn(), manyOrNone: jest.fn()}
jest.mock('shared/supabase/init', () => ({
  ...jest.requireActual('shared/supabase/init'),
  createSupabaseDirectClient: () => mockPg,
}))
jest.mock('api/get-profiles', () => ({
  ...jest.requireActual('api/get-profiles'),
  loadProfiles: async () => ({profiles: [], count: 0}),
}))

import {shownInSearchSql} from 'api/get-profiles'
import {SpaceSlug} from 'common/spaces'
import {type Stats} from 'common/stats'

// Every row shape the handler reads from `one`, all zero.
const ZERO_ROW = {
  count: 0,
  chars: 0,
  messages: 0,
  conversations: 0,
  proposals: 0,
  ballots: 0,
  prompts: 0,
  answers: 0,
  base: 0,
  replied: 0,
  members: 0,
  countries: 0,
  relationship: 0,
  work: 0,
  giving: 0,
  time: 0,
  preparing: 0,
  verified: 0,
}

const MEMBER_SQL = 'p.disabled is not true and not u.is_banned_from_posting'

/** Runs /stats for a scope on a fresh module (its hour-long cache would answer a second call) and
 *  returns every SQL string it sent, with the response. */
async function runStats(space?: SpaceSlug) {
  jest.resetModules()
  const {stats} = await import('api/stats')
  const result = (await stats(space ? {space} : {}, undefined as any, {} as any)) as Stats
  const sql = [...mockPg.one.mock.calls, ...mockPg.manyOrNone.mock.calls].map(([q]) => String(q))
  return {result, sql}
}

const squash = (sql: string) => sql.replace(/\s+/g, ' ')

describe('stats', () => {
  beforeEach(() => {
    mockPg.one.mockReset().mockResolvedValue(ZERO_ROW)
    mockPg.manyOrNone.mockReset().mockResolvedValue([])
  })

  describe('of all of Compass', () => {
    it('counts members as profiles neither paused nor banned, not every account', async () => {
      const {sql} = await runStats()
      const memberCount = sql.find((q) => /^select count\(\*\)::int as count from \(/i.test(q))
      expect(memberCount).toBeDefined()
      expect(squash(memberCount!)).toContain(MEMBER_SQL)
      expect(sql.some((q) => /from users\b/i.test(q) && !/join users/i.test(q))).toBe(false)
    })

    it('counts the growth series over the same members', async () => {
      const {sql} = await runStats()
      const growth = sql.find((q) => q.includes('as completed'))!
      expect(squash(growth)).toContain(MEMBER_SQL)
      expect(growth).toContain('p.created_time')
    })

    it('counts active members, countries and conversations over the same members', async () => {
      const {sql} = await runStats()
      const active = sql.find((q) => q.includes('from user_activity'))!
      expect(squash(active)).toContain(MEMBER_SQL)
      const countries = sql.find((q) => q.includes('group by country'))!
      expect(squash(countries)).toContain(MEMBER_SQL)
      const messages = sql.find((q) => q.includes('as conversations'))!
      expect(squash(messages)).toContain(MEMBER_SQL)
    })

    it('sends the member count as both users and profiles', async () => {
      mockPg.one.mockResolvedValue({...ZERO_ROW, count: 7})
      const {result} = await runStats()
      expect(result.profiles).toBe(7)
      expect(result.users).toBe(7)
    })
  })

  describe.each(['vegan', 'impact'] as const)('of the %s space', (space) => {
    it('keeps the membership and the member rule', async () => {
      const {sql} = await runStats(space)
      const growth = squash(sql.find((q) => q.includes('as completed'))!)
      expect(growth).toContain('sm.removed_until is null')
      expect(growth).toContain(MEMBER_SQL)
      expect(growth).toContain(`sm.space = '${space}'`)
      expect(growth).toContain('sm.joined_at')
    })
  })

  // "Words per profile" includes what a member wrote under their prompt answers, which are rows of
  // another table: each query ties them to the profile by the name it gives the profiles table.
  describe('the words-per-profile average', () => {
    const answers = (owner: string) =>
      `from compatibility_answers ca where ca.creator_id = ${owner}`

    it('adds the prompt answers of each profile, for all of Compass', async () => {
      const {sql} = await runStats()
      const average = sql.filter((q) => q.includes('as chars') && !q.includes('space_members sm'))
      expect(average).toHaveLength(1)
      expect(squash(average[0])).toContain(answers('profiles.user_id'))
    })

    it('adds them for each space too', async () => {
      const {sql} = await runStats()
      const spaces = sql.filter((q) => q.includes('as chars') && q.includes('space_members sm'))
      expect(spaces.length).toBeGreaterThanOrEqual(2)
      for (const q of spaces) expect(squash(q)).toContain(answers('p.user_id'))
    })
  })

  // "Completed" is the search's own test, so the chart, the band above it and the search agree.
  describe.each([undefined, 'vegan', 'impact'] as const)('the growth series (%s)', (space) => {
    it('counts a profile as completed by the search definition', async () => {
      const {sql} = await runStats(space)
      const growth = sql.find((q) => q.includes('as completed'))!
      expect(growth).toContain(shownInSearchSql('p'))
      expect(growth).not.toContain('bio_length >= 100')
    })
  })
})
