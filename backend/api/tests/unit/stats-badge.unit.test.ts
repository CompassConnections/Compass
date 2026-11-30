// The badge the repository's README shows: the numbers of `stats`, in the shape shields.io reads.
const mockStats = jest.fn()
jest.mock('api/stats', () => ({stats: (...args: unknown[]) => mockStats(...args)}))

import {statsBadge} from 'api/stats-badge'

const day = (daysAgo: number) =>
  new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)

describe('stats-badge', () => {
  beforeEach(() => mockStats.mockReset())

  it('answers in the shape shields.io draws a badge from, with the rounded sentence', async () => {
    mockStats.mockResolvedValue({
      profiles: 1179,
      memberGrowth: [
        {day: day(200), total: 823, completed: 400},
        {day: day(70), total: 128, completed: 60},
        {day: day(40), total: 145, completed: 70},
        {day: day(5), total: 83, completed: 40},
      ],
    })

    const badge = await statsBadge({}, undefined, {} as any)

    expect(badge).toEqual({
      schemaVersion: 1,
      label: '',
      message: '1100+ members and 110+ joining every month',
      color: 'blue',
      cacheSeconds: 3600,
    })
  })

  it('reads the numbers of all of Compass, not of one space', async () => {
    mockStats.mockResolvedValue({profiles: 250, memberGrowth: []})

    await statsBadge({}, undefined, {} as any)

    expect(mockStats).toHaveBeenCalledWith({}, undefined, expect.anything())
  })
})
