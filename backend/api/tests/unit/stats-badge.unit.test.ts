// The badge the repository's README shows: the numbers of `stats`, in the shape shields.io reads.
const mockStats = jest.fn()
jest.mock('api/stats', () => ({stats: (...args: unknown[]) => mockStats(...args)}))

import {statsBadge} from 'api/stats-badge'

const day = (daysAgo: number) =>
  new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)

describe('stats-badge', () => {
  beforeEach(() => mockStats.mockReset())

  const growth = () => ({
    profiles: 1179,
    memberGrowth: [
      {day: day(200), total: 823, completed: 400},
      {day: day(70), total: 128, completed: 60},
      {day: day(40), total: 145, completed: 70},
      {day: day(5), total: 83, completed: 40},
    ],
  })

  it('answers the members badge by default, in the shape shields.io draws a badge from', async () => {
    mockStats.mockResolvedValue(growth())

    const badge = await statsBadge({}, undefined, {} as any)

    expect(badge).toEqual({
      schemaVersion: 1,
      label: 'members',
      message: '1100+',
      color: 'C9B185',
      cacheSeconds: 3600,
    })
    expect(await statsBadge({badge: 'members'}, undefined, {} as any)).toEqual(badge)
  })

  // The last 30 days alone (83), not an average with the two windows before them.
  it('answers the monthly arrivals in a colour of their own', async () => {
    mockStats.mockResolvedValue(growth())

    const badge = await statsBadge({badge: 'joining'}, undefined, {} as any)

    expect(badge).toEqual({
      schemaVersion: 1,
      label: 'joining every month',
      message: '80+',
      color: '001026',
      cacheSeconds: 3600,
    })
  })

  it('reads the numbers of all of Compass, not of one space', async () => {
    mockStats.mockResolvedValue({profiles: 250, memberGrowth: []})

    await statsBadge({}, undefined, {} as any)

    expect(mockStats).toHaveBeenCalledWith({}, undefined, expect.anything())
  })
})
