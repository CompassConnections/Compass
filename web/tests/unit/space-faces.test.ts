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

  it('has no floor: one member is shown, and members without a photo are ignored', () => {
    expect(MIN_SPACE_FACES).toBe(0)
    const spotlights = [member(1, ['vegan']), member(50, ['vegan'], false)]
    expect(pickSpaceFacesAlone(spotlights, 0).vegan.map((s) => s.id)).toEqual([1])
    expect(pickSpaceFacesAlone([member(50, ['vegan'], false)], 0).vegan).toEqual([])
  })

  it('turns by day, so the same member is not always first', () => {
    const spotlights = [1, 2, 3, 4, 5, 6].map((id) => member(id, ['impact']))
    const first = (now: number) => pickSpaceFacesAlone(spotlights, now).impact[0].id
    expect(first(0)).not.toBe(first(DAY_MS))
  })

  it('shows different members under each space while there are enough of them', () => {
    // Members of one space stand under it, and the members of both are shared out: each under one.
    const spotlights = [
      ...[1, 2].map((id) => member(id, ['vegan'])),
      ...[3, 4].map((id) => member(id, ['impact'])),
      ...[5, 6, 7, 8].map((id) => member(id, ['vegan', 'impact'])),
    ]
    for (let day = 0; day < 20; day++) {
      const {vegan, impact} = pickSpaceFacesAlone(spotlights, day * DAY_MS)
      const ids = (faces: PublicSpotlight[]) => faces.map((s) => s.id)
      expect(vegan).toHaveLength(MAX_SPACE_FACES)
      expect(impact).toHaveLength(MAX_SPACE_FACES)
      expect(ids(vegan)).toEqual(expect.arrayContaining([1, 2]))
      expect(ids(impact)).toEqual(expect.arrayContaining([3, 4]))
      expect(new Set([...ids(vegan), ...ids(impact)]).size).toBe(8)
    }
  })

  it('puts a member under two spaces only when nobody else is left for the place', () => {
    // Five members of both spaces for eight places: everyone is shown, three of them twice, and
    // nobody twice under one space.
    const spotlights = [1, 2, 3, 4, 5].map((id) => member(id, ['vegan', 'impact']))
    for (let day = 0; day < 20; day++) {
      const {vegan, impact} = pickSpaceFacesAlone(spotlights, day * DAY_MS)
      for (const faces of [vegan, impact]) {
        expect(faces).toHaveLength(MAX_SPACE_FACES)
        expect(new Set(faces.map((s) => s.id)).size).toBe(MAX_SPACE_FACES)
      }
      expect(new Set([...vegan, ...impact].map((s) => s.id)).size).toBe(5)
    }
  })

  it('never puts a member under a space they are not in', () => {
    const spotlights = [
      ...[1, 2, 3, 4, 5, 6].map((id) => member(id, ['vegan'])),
      ...[7, 8].map((id) => member(id, ['vegan', 'impact'])),
      member(9, ['impact']),
      member(10, []),
    ]
    const {vegan, impact} = pickSpaceFacesAlone(spotlights, 0)
    expect(vegan.every((s) => s.spaces.includes('vegan'))).toBe(true)
    // Three members of the Impact space, and all three under it, though vegans are left over.
    expect(impact.map((s) => s.id).sort()).toEqual([7, 8, 9])
    expect(vegan.some((s) => [7, 8].includes(s.id))).toBe(false)
  })

  it('drops a member who is no longer shown, and keeps the others', () => {
    const spotlights = [1, 2, 3].map((id) => member(id, ['impact']))
    const built = pickSpaceFacesAlone(spotlights, 0)
    expect(keepLiveSpaceFaces(built, () => true).impact).toHaveLength(3)
    expect(keepLiveSpaceFaces(built, (id) => id !== 2).impact).toHaveLength(2)
  })
})
