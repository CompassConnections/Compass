import {type PublicSpotlight} from 'common/profiles/spotlights'
import {DAY_MS} from 'common/util/time'
import {intersection, uniq} from 'lodash'
import {MAX_MEMBER_ROW, MIN_MEMBER_ROW, pickAboutRow, pickHomeMembers} from 'web/lib/home/home-data'

jest.mock('web/lib/api', () => ({api: jest.fn()}))

const members = (count: number) =>
  Array.from(
    {length: count},
    (_, i) => ({id: i + 1, photoUrl: `https://example.com/${i + 1}.jpg`}) as PublicSpotlight,
  )
const ids = (row: PublicSpotlight[]) => row.map((s) => s.id)
// Many days, so no pick holds by the luck of one date.
const days = (count: number) => Array.from({length: count}, (_, day) => day * DAY_MS)

describe('pickAboutRow', () => {
  it('shares nobody with the home page when enough members consent', () => {
    const all = members(12)
    for (const now of days(30)) {
      const home = pickHomeMembers(all, now)
      const about = pickAboutRow(all, now)
      expect(about).toHaveLength(MAX_MEMBER_ROW)
      expect(intersection(ids(about), ids([home.hero!, ...home.row]))).toEqual([])
    }
  })

  it('takes the hero before anyone of the home row', () => {
    // Ten members: five in the home row, the hero, and four shown nowhere.
    const all = members(10)
    for (const now of days(30)) {
      const home = pickHomeMembers(all, now)
      const about = pickAboutRow(all, now)
      expect(about).toHaveLength(MAX_MEMBER_ROW)
      expect(intersection(ids(about), ids(home.row))).toEqual([])
      expect(ids(about)).toContain(home.hero!.id)
    }
  })

  it('fills the row from the home page when there is nobody else, without showing anyone twice', () => {
    const all = members(6)
    for (const now of days(30)) {
      const about = pickAboutRow(all, now)
      expect(about).toHaveLength(MAX_MEMBER_ROW)
      expect(uniq(ids(about))).toHaveLength(MAX_MEMBER_ROW)
    }
  })

  it('has no floor: a row of one is shown, none with nobody, and members without a photo are ignored', () => {
    expect(MIN_MEMBER_ROW).toBe(0)
    expect(pickAboutRow(members(1))).toHaveLength(1)
    expect(pickAboutRow(members(3))).toHaveLength(3)
    expect(pickAboutRow([])).toEqual([])
    const noPhotos = members(8).map((s) => ({...s, photoUrl: null}) as unknown as PublicSpotlight)
    expect(pickAboutRow(noPhotos)).toEqual([])
  })
})
