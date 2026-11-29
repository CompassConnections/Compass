import {type PublicSpotlight} from 'common/profiles/spotlights'
import {DAY_MS} from 'common/util/time'
import {
  keepLiveSpaceFaces,
  MAX_SPACE_FACES,
  MIN_SPACE_FACES,
  pickSpaceFacesAlone,
} from 'web/lib/home/home-data'

/**
 * The faces under each space on `/spaces`: members who agreed to be shown, with a photo, in that
 * space; none for a space below the floor, since two faces read as "nobody is in it".
 */
const member = (id: number, spaces: string[], photo = true) =>
  ({
    id,
    spaces,
    photoUrl: photo ? `https://example.org/${id}.jpg` : null,
  }) as unknown as PublicSpotlight

describe('pickSpaceFacesAlone', () => {
  it('shows members of the space who have a photo, up to the cap', () => {
    const spotlights = [1, 2, 3, 4, 5, 6].map((id) => member(id, ['impact']))
    const faces = pickSpaceFacesAlone(spotlights, 0)
    expect(faces.impact).toHaveLength(MAX_SPACE_FACES)
    expect(faces.vegan).toEqual([])
  })

  it('shows nobody for a space under the floor, and ignores members without a photo', () => {
    const spotlights = [
      ...Array.from({length: MIN_SPACE_FACES - 1}, (_, i) => member(i + 1, ['vegan'])),
      member(50, ['vegan'], false),
    ]
    expect(pickSpaceFacesAlone(spotlights, 0).vegan).toEqual([])
  })

  it('turns by day, so the same member is not always first', () => {
    const spotlights = [1, 2, 3, 4, 5, 6].map((id) => member(id, ['impact']))
    const first = (now: number) => pickSpaceFacesAlone(spotlights, now).impact[0].id
    expect(first(0)).not.toBe(first(DAY_MS))
  })

  it('drops a member who is no longer shown, and the whole row when too few are left', () => {
    const spotlights = [1, 2, 3].map((id) => member(id, ['impact']))
    const built = pickSpaceFacesAlone(spotlights, 0)
    expect(keepLiveSpaceFaces(built, () => true).impact).toHaveLength(3)
    expect(keepLiveSpaceFaces(built, (id) => id !== 2).impact).toEqual([])
  })
})
