import {
  formatLedgerDate,
  formatUsdCents,
  formatWholeUsd,
  LedgerExpense,
  LedgerGift,
  spendByMonth,
  summarizeLedger,
} from 'common/financials'

// The totals every money page states, computed from the rows `get-financials` reads. Made-up rows:
// the real ones live in the database.
const expenses: LedgerExpense[] = [
  {date: '2025-03-10', label: 'Domain 1 year', category: 'domain', amountCents: 1200},
  {date: '2025-05-01', label: 'Cloud 1 month', category: 'api-hosting', amountCents: 2550},
  {date: '2025-05-21', label: 'Database 1 month', category: 'database', amountCents: 3000},
  {date: '2026-01-01', label: 'Cloud 1 month', category: 'api-hosting', amountCents: 2875},
  {date: '2026-02-14', label: 'Store account', category: 'app-stores', amountCents: 9900},
]
const gifts: LedgerGift[] = [
  {date: '2025-06-02', provider: 'paypal', givenCents: 2000, receivedCents: 1912},
  {date: '2025-11-30', provider: 'open-collective', givenCents: 1500, receivedCents: 1305},
  // A gift whose provider was never recorded, and which cost nothing to receive.
  {date: '2026-03-03', provider: null, givenCents: 500, receivedCents: 500},
]

describe('summarizeLedger', () => {
  const s = summarizeLedger(expenses, gifts)

  it('totals spent, given, fees, received and the shortfall', () => {
    expect(s.spentCents).toBe(19525)
    expect(s.givenCents).toBe(4000)
    expect(s.receivedCents).toBe(3717)
    expect(s.feesCents).toBe(283)
    expect(s.shortfallCents).toBe(19525 - 3717)
    expect(s.giftCount).toBe(3)
  })

  it('sums each category, every category present', () => {
    expect(s.byCategory).toEqual({
      'api-hosting': 5425,
      database: 3000,
      'app-stores': 9900,
      'location-data': 0,
      domain: 1200,
    })
  })

  it('splits each category by year, and the years add up to the total', () => {
    expect(s.years).toEqual([2025, 2026])
    expect(s.byYear).toEqual({2025: 6750, 2026: 12775})
    expect(s.byCategoryAndYear['api-hosting']).toEqual({2025: 2550, 2026: 2875})
    expect(s.byCategoryAndYear['location-data']).toEqual({2025: 0, 2026: 0})
    const cells = Object.values(s.byCategoryAndYear).flatMap((y) => Object.values(y))
    expect(cells.reduce((a, b) => a + b, 0)).toBe(s.spentCents)
  })

  it('averages the spending over the calendar months it spans, both ends included', () => {
    // March 2025 to February 2026: 12 months.
    expect(s.monthlyAverageCents).toBe(Math.round(19525 / 12))
  })

  it('dates the last expense and the last gift apart', () => {
    // The last gift is newer than the last expense, and must not stand for it.
    expect(s.lastExpenseDate).toBe('2026-02-14')
    expect(s.lastGiftDate).toBe('2026-03-03')
  })

  it('does not depend on the order of the rows', () => {
    expect(summarizeLedger([...expenses].reverse(), [...gifts].reverse())).toEqual(s)
  })

  it('handles empty lists', () => {
    const empty = summarizeLedger([], [])
    expect(empty.spentCents).toBe(0)
    expect(empty.giftCount).toBe(0)
    expect(empty.monthlyAverageCents).toBe(0)
    expect(empty.lastExpenseDate).toBeNull()
    expect(empty.lastGiftDate).toBeNull()
    expect(empty.years).toEqual([])
    expect(empty.byCategory.database).toBe(0)
  })

  it('counts a month of a single expense as one month', () => {
    expect(summarizeLedger([expenses[0]], []).monthlyAverageCents).toBe(1200)
  })
})

describe('spendByMonth', () => {
  const months = spendByMonth(expenses)

  it('has one entry per calendar month, from the first expense to the last, oldest first', () => {
    // March 2025 to February 2026, as the monthly average counts them.
    expect(months).toHaveLength(12)
    expect(months[0].month).toBe('2025-03')
    expect(months.at(-1)?.month).toBe('2026-02')
    expect(months.map((m) => m.month)).toContain('2025-12')
  })

  it('sums the expenses of a month, and keeps a month without one at zero', () => {
    expect(months.find((m) => m.month === '2025-05')?.cents).toBe(2550 + 3000)
    expect(months.find((m) => m.month === '2025-04')?.cents).toBe(0)
    expect(months.find((m) => m.month === '2026-02')?.cents).toBe(9900)
  })

  it('adds up to the total, and its mean is the monthly average', () => {
    const total = months.reduce((a, m) => a + m.cents, 0)
    expect(total).toBe(19525)
    expect(Math.round(total / months.length)).toBe(
      summarizeLedger(expenses, []).monthlyAverageCents,
    )
  })

  it('does not depend on the order of the rows', () => {
    expect(spendByMonth([...expenses].reverse())).toEqual(months)
  })

  it('crosses a year boundary without skipping or repeating a month', () => {
    const span = spendByMonth([
      {date: '2025-11-30', label: 'a', category: 'domain', amountCents: 100},
      {date: '2026-02-01', label: 'b', category: 'domain', amountCents: 200},
    ])
    expect(span.map((m) => m.month)).toEqual(['2025-11', '2025-12', '2026-01', '2026-02'])
  })

  it('is empty without expenses', () => {
    expect(spendByMonth([])).toEqual([])
  })
})

describe('formatting', () => {
  // Intl puts a no-break space between the figure and the sign in French and German.
  const plain = (s: string) => s.replace(/\s/g, ' ')

  it('writes the plain dollar sign in every locale, with cents', () => {
    expect(formatUsdCents(71813, 'en')).toBe('$718.13')
    expect(plain(formatUsdCents(71813, 'fr'))).toBe('718,13 $')
    expect(plain(formatUsdCents(71813, 'de'))).toBe('718,13 $')
  })

  it('drops the cents of a round gift only when asked', () => {
    expect(formatUsdCents(5000, 'en', {wholeDollars: true})).toBe('$50')
    expect(formatUsdCents(5050, 'en', {wholeDollars: true})).toBe('$50.50')
    expect(formatUsdCents(5000, 'en')).toBe('$50.00')
  })

  it('rounds to the dollar for prose', () => {
    expect(formatWholeUsd(71813, 'en')).toBe('$718')
    expect(formatWholeUsd(4788, 'en')).toBe('$48')
  })

  it('reads a ledger day in UTC, so it never shifts by a day', () => {
    expect(formatLedgerDate('2026-11-04', 'en')).toBe('November 4, 2026')
    expect(formatLedgerDate('2026-01-01', 'en')).toBe('January 1, 2026')
    expect(formatLedgerDate('2026-11-04', 'en', 'medium')).toBe('Nov 4, 2026')
  })
})
