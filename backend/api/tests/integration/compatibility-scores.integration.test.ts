import {recomputeCompatibilityScoresForUser} from 'shared/compatibility/compute-scores'

import {getTestDb, resetDb, seedUser} from './helpers/db'

const MEMBER = 'member'
const STAYING = 'staying'
const LEAVING = 'leaving'

const profile = {looking_for_matches: true, pinned_url: 'https://example.com/photo.jpg'}

const partnersOf = (userId: string) =>
  getTestDb().map(
    `select case when user_id_1 = $1 then user_id_2 else user_id_1 end as partner
     from compatibility_scores
     where $1 in (user_id_1, user_id_2)
     order by partner`,
    [userId],
    (r) => r.partner as string,
  )

/** Until the score write is held up by the deletion, which proves the two overlapped. */
const waitForBlockedWrite = async () => {
  const deadline = Date.now() + 5000
  while (Date.now() < deadline) {
    const {blocked} = await getTestDb().one(
      `select exists (select from pg_stat_activity
                      where datname = current_database()
                        and wait_event_type = 'Lock'
                        and query like '%insert into compatibility_scores%') as blocked`,
    )
    if (blocked) return
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
  throw new Error('The score write never waited for the deletion')
}

describe('recomputeCompatibilityScoresForUser', () => {
  beforeEach(async () => {
    await resetDb()
    for (const id of [MEMBER, STAYING, LEAVING]) await seedUser(id, {profile})
  })

  it('writes a row for each candidate', async () => {
    await recomputeCompatibilityScoresForUser(MEMBER)
    expect(await partnersOf(MEMBER)).toEqual([LEAVING, STAYING])
  })

  // The deletion is not committed when the candidates are read, so the leaving account is scored, and
  // it is gone by the time the rows are written.
  it.each([
    ['a candidate', LEAVING, [STAYING]],
    ['the member', MEMBER, []],
  ])('does not fail when %s is deleted meanwhile', async (_, deleted, partners) => {
    let recompute: Promise<unknown> | undefined
    await getTestDb().tx(async (tx) => {
      await tx.none('delete from users where id = $1', [deleted])
      recompute = recomputeCompatibilityScoresForUser(MEMBER)
      // Handled by the `await` below; this only keeps an early failure from being unhandled.
      recompute.catch(() => {})
      await waitForBlockedWrite()
    })
    await recompute
    expect(await partnersOf(MEMBER)).toEqual(partners)
  })
})
