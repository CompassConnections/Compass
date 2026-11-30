jest.mock('shared/supabase/init')

import {getFinancials} from 'api/get-financials'
import {PublicFinancials} from 'common/financials'
import * as supabaseInit from 'shared/supabase/init'

// The public accounts on /financials, /donate and About. The database does the filtering, the
// grouping and the ordering, so these check that the one statement asks for them, and that the rows
// come back in the shape the pages draw, with the totals computed from them.
describe('getFinancials', () => {
  let mockPg: any

  const empty = {expenses: [], gifts: [], donors: []}

  beforeEach(() => {
    jest.resetAllMocks()
    mockPg = {one: jest.fn().mockResolvedValue(empty)}
    ;(supabaseInit.createSupabaseDirectClient as jest.Mock).mockReturnValue(mockPg)
  })

  // Handlers are typed as "the response, or a continuation"; this one never continues.
  const call = async () =>
    (await getFinancials({} as any, undefined as any, {} as any)) as PublicFinancials

  const query = async () => {
    await call()
    return mockPg.one.mock.calls[0][0] as string
  }

  // The supporters' subquery, the last of the three.
  const donorsSql = async () => (await query()).split(') as gifts,')[1]

  describe('the query', () => {
    it('is one statement, with no input from the caller', async () => {
      await call()
      expect(mockPg.one).toHaveBeenCalledTimes(1)
      expect(mockPg.one.mock.calls[0]).toHaveLength(1)
    })

    it('reads every gift, guests included, as given and received after the fee', async () => {
      const sql = (await query()).split(') as gifts,')[0]
      expect(sql).toContain('amount_cents - fee_cents as received_cents')
      // No join to users or profiles for the gifts: a gift without an account is a gift.
      expect(sql.split(') as expenses,')[1]).not.toMatch(/join/)
      // And nothing that names the donor.
      expect(sql).not.toMatch(/user_id|note|name/)
    })

    it('leaves members who hid their badge off the list: one switch for both', async () => {
      expect(await donorsSql()).toContain('not p.donor_badge_hidden')
    })

    it('leaves banned members, deleted accounts and disabled profiles off the list', async () => {
      const sql = await donorsSql()
      expect(sql).toContain('not coalesce(u.is_banned_from_posting, false)')
      expect(sql).toContain("u.data ->> 'userDeleted'")
      expect(sql).toContain('not coalesce(p.disabled, false)')
    })

    it('lists only gifts tied to a member, summed over all time, most recent first', async () => {
      const sql = await donorsSql()
      // An inner join to users: a guest gift has no member and cannot be on the list.
      expect(sql).toMatch(/from donations d\s+join users u on u.id = d.user_id/)
      expect(sql).toContain('sum(d.amount_cents) as total_cents')
      expect(sql).not.toMatch(/where[^]*donated_at >/)
      expect(sql).toContain('group by u.id')
      expect(sql).toContain('order by s.last_donated_at desc')
    })
  })

  it('answers empty lists and zero totals with nothing recorded', async () => {
    const res = await call()
    expect(res.expenses).toEqual([])
    expect(res.gifts).toEqual([])
    expect(res.donors).toEqual([])
    expect(res.summary.spentCents).toBe(0)
    expect(res.summary.lastGiftDate).toBeNull()
  })

  it('counts guest gifts in the totals while only members are on the list', async () => {
    mockPg.one.mockResolvedValue({
      expenses: [
        {date: '2026-02-01', label: 'Cloud 1 month', category: 'api-hosting', amount_cents: 3125},
        {date: '2026-01-21', label: 'Database 1 month', category: 'database', amount_cents: 2500},
      ],
      gifts: [
        // A guest gift through Open Collective, with its fee.
        {date: '2026-01-30', provider: 'open-collective', given_cents: 2500, received_cents: 2210},
        // A member's gift.
        {date: '2026-01-05', provider: 'paypal', given_cents: 1500, received_cents: 1426},
      ],
      donors: [
        {
          name: 'Ada',
          username: 'ada',
          avatar_url: null,
          // `sum` of an integer column arrives as a bigint string.
          total_cents: '1500',
          first_year: 2026,
          badge_current: true,
        },
      ],
    })

    const res = await call()

    expect(res.summary.givenCents).toBe(4000)
    expect(res.summary.receivedCents).toBe(3636)
    expect(res.summary.feesCents).toBe(364)
    expect(res.summary.giftCount).toBe(2)
    expect(res.summary.spentCents).toBe(5625)
    expect(res.summary.shortfallCents).toBe(5625 - 3636)
    expect(res.summary.lastExpenseDate).toBe('2026-02-01')
    expect(res.summary.lastGiftDate).toBe('2026-01-30')
    expect(res.gifts[0]).toEqual({
      date: '2026-01-30',
      provider: 'open-collective',
      givenCents: 2500,
      receivedCents: 2210,
    })
    expect(res.donors).toEqual([
      {
        name: 'Ada',
        username: 'ada',
        avatarUrl: null,
        totalCents: 1500,
        firstYear: 2026,
        badgeCurrent: true,
      },
    ])
  })
})
