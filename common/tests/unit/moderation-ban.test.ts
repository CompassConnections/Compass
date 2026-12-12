import {
  canBrowseWhileBanned,
  HOLD_CAUSES,
  holdReasonOfCause,
  isHoldCause,
  isNewAccount,
  isNewForReports,
  reportersToHold,
} from 'common/moderation/ban'

// The numbers of docs/automatic-moderation.md, at their edges.
const NOW = Date.UTC(2026, 11, 11)
const HOUR = 60 * 60 * 1000
const DAY = 24 * HOUR

describe('the new-account conversation limit', () => {
  it('covers an account for its first 48 hours', () => {
    expect(isNewAccount(NOW, NOW)).toBe(true)
    expect(isNewAccount(NOW - 48 * HOUR + 1, NOW)).toBe(true)
    expect(isNewAccount(NOW - 48 * HOUR, NOW)).toBe(false)
  })
})

describe('reports that hold an account', () => {
  it('take one member in an account’s first week, and two after it', () => {
    expect(reportersToHold(NOW, NOW)).toBe(1)
    expect(reportersToHold(NOW - 7 * DAY + 1, NOW)).toBe(1)
    expect(reportersToHold(NOW - 7 * DAY, NOW)).toBe(2)
    expect(isNewForReports(NOW - 7 * DAY, NOW)).toBe(false)
  })

  it('are stored as a provisional hold a store build already knows, with their own cause', () => {
    expect(isHoldCause('reports')).toBe(true)
    expect(holdReasonOfCause('reports')).toBe('under_review')
    // Every other automatic hold keeps the reason it had.
    for (const cause of HOLD_CAUSES.filter((c) => c !== 'reports')) {
      expect(holdReasonOfCause(cause)).toBe('auto_rate_limit')
    }
    // Either way the member can still look around: nobody has judged them.
    for (const cause of HOLD_CAUSES) {
      expect(canBrowseWhileBanned(holdReasonOfCause(cause))).toBe(true)
    }
  })
})
