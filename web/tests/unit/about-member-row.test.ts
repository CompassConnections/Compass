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
// Every day of a full turn, so no pick holds by the luck of one date.
const days = (count: number) => Array.from({length: count}, (_, day) => day * DAY_MS)

describe('pickAboutRow', () => {
  it('shares nobody with the home page when enough members consent', () => {
    const all = members(12)
    for (const now of days(12)) {
      const home = pickHomeMembers(all, now)
      const about = pickAboutRow(all, now)
      expect(about).toHaveLength(MAX_MEMBER_ROW)
      expect(intersection(ids(about), ids([home.hero!, home.quote!, ...home.row]))).toEqual([])
    }
  })

  it('takes the hero and the quoted member before anyone of the home row', () => {
    // Ten members: five in the home row, the hero, the quoted one, and three shown nowhere.
    const all = members(10)
    for (const now of days(10)) {
      const home = pickHomeMembers(all, now)
      const about = pickAboutRow(all, now)
      expect(about).toHaveLength(MAX_MEMBER_ROW)
      expect(intersection(ids(about), ids(home.row))).toEqual([])
    }
  })

  it('fills the row from the home page when there is nobody else, without showing anyone twice', () => {
    const all = members(6)
    for (const now of days(6)) {
      const about = pickAboutRow(all, now)
      expect(about).toHaveLength(MAX_MEMBER_ROW)
      expect(uniq(ids(about))).toHaveLength(MAX_MEMBER_ROW)
    }
  })

  it('leaves the row out under the floor of the home row, and ignores members without a photo', () => {
    expect(pickAboutRow(members(MIN_MEMBER_ROW - 1))).toEqual([])
    const noPhotos = members(8).map((s) => ({...s, photoUrl: null}) as unknown as PublicSpotlight)
    expect(pickAboutRow(noPhotos)).toEqual([])
  })
})
