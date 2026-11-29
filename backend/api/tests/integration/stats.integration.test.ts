import {MIN_BIO_LENGTH} from 'common/constants'
import {type Stats} from 'common/stats'
import * as supabaseInit from 'shared/supabase/init'

import {getTestDb, resetDb, seedUser} from './helpers/db'

// Who /stats counts as a member, against real Postgres: a profile that is neither paused nor banned.
// An incomplete profile is a member; so is one not looking for matches. The growth series counts the
// same people, so its total is the headline, and its `completed` is the search's own test.

/**
 * /stats on a fresh module: its hour-long cache would otherwise answer with an earlier test's data.
 * The database module is handed back as it is, so the fresh copy shares the suite's one pool.
 */
async function freshStats(): Promise<Stats> {
  jest.resetModules()
  jest.doMock('shared/supabase/init', () => supabaseInit)
  const {stats} = await import('api/stats')
  return (await stats({}, undefined as any, {} as any)) as Stats
}

describe('stats members', () => {
  beforeEach(async () => {
    await resetDb()
    await seedUser('written', {profile: {bio_length: MIN_BIO_LENGTH, country: 'France'}})
    await seedUser('headline_only', {profile: {headline: 'Loves hiking', country: 'Italy'}})
    await seedUser('incomplete')
    await seedUser('not_looking', {profile: {looking_for_matches: false}})
    await seedUser('paused', {profile: {disabled: true, country: 'Spain'}})
    await seedUser('banned', {
      user: {is_banned_from_posting: true},
      profile: {headline: 'Spam', country: 'Germany'},
    })
  })

  it('counts profiles neither paused nor banned', async () => {
    const s = await freshStats()
    expect(s.profiles).toBe(4)
    expect(s.users).toBe(4)
  })

  it('counts countries over the same members', async () => {
    const s = await freshStats()
    expect(s.countries.map((c) => c.country).sort()).toEqual(['France', 'Italy'])
    expect(s.countryCount).toBe(2)
  })

  it('draws the growth series over the same members, with completed by the search definition', async () => {
    const s = await freshStats()
    const total = s.memberGrowth.reduce((n, d) => n + d.total, 0)
    const completed = s.memberGrowth.reduce((n, d) => n + d.completed, 0)
    expect(total).toBe(s.profiles)
    // A bio of MIN_BIO_LENGTH characters, or a headline: `written` and `headline_only`.
    expect(completed).toBe(2)
  })

  // "Words per profile" counts what a member wrote in their own words. `written` has a bio of
  // MIN_BIO_LENGTH characters and `headline_only` a headline of 12; they are the two a search lists.
  it('averages the bio and the headline over the profiles a search lists', async () => {
    const s = await freshStats()
    expect(s.averageFreeTextChars).toBe(Math.round((MIN_BIO_LENGTH + 'Loves hiking'.length) / 2))
  })

  it('counts what a member wrote under their prompt answers, over all their answers', async () => {
    const pg = getTestDb()
    const first = 'Because I could not do otherwise.'
    const second = 'Only at weekends.'
    for (const explanation of [first, second, null]) {
      const {id} = await pg.one(
        `insert into compatibility_prompts (question, answer_type) values ('Question?', 'multiple_choice')
         returning id`,
      )
      await pg.none(
        `insert into compatibility_answers (creator_id, question_id, multiple_choice, pref_choices, importance, explanation)
         values ('written', $1, 0, '{0}', 1, $2)`,
        [id, explanation],
      )
    }
    // A member the search does not list: what they wrote is not in the average.
    const {id} = await pg.one(
      `insert into compatibility_prompts (question, answer_type) values ('Question?', 'multiple_choice')
       returning id`,
    )
    await pg.none(
      `insert into compatibility_answers (creator_id, question_id, multiple_choice, pref_choices, importance, explanation)
       values ('incomplete', $1, 0, '{0}', 1, 'Not read by anyone yet.')`,
      [id],
    )
    const s = await freshStats()
    const written = MIN_BIO_LENGTH + first.length + second.length
    expect(s.averageFreeTextChars).toBe(Math.round((written + 'Loves hiking'.length) / 2))
  })

  it('does not count an account with no profile row', async () => {
    await getTestDb().none(
      `insert into users (id, name, username, data) values ('no_profile', 'No profile', 'no_profile', '{}')`,
    )
    const s = await freshStats()
    expect(s.profiles).toBe(4)
  })
})
