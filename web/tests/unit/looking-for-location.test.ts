import {getLookingForLocation} from 'web/components/filters/use-filters'

// The "lives near" search that "Who I'm looking for" applies: the member's own city, at the distance
// they stated in their profile.
const profile = (over: Record<string, unknown>) =>
  ({
    city: 'Grenoble',
    city_latitude: 45.1885,
    city_longitude: 5.7245,
    geodb_city_id: '143886',
    pref_max_distance: 250,
    ...over,
  }) as any

describe('getLookingForLocation', () => {
  it('is the profile city at the stated distance', () => {
    expect(getLookingForLocation(profile({}))).toEqual({
      location: {id: '143886', name: 'Grenoble', lat: 45.1885, lon: 5.7245},
      radius: 250,
    })
  })

  // The bug a member reported: a city with coordinates and no id of its own got no distance at all.
  it('still applies for a city that has coordinates and no city id', () => {
    const found = getLookingForLocation(profile({geodb_city_id: null}))
    expect(found?.radius).toBe(250)
    expect(found?.location).toMatchObject({name: 'Grenoble', lat: 45.1885, lon: 5.7245})
    expect(found?.location.id).toBeTruthy()
  })

  it('is nothing at "any distance"', () => {
    expect(getLookingForLocation(profile({pref_max_distance: null}))).toBeUndefined()
  })

  it('is nothing without a city to measure from', () => {
    expect(getLookingForLocation(profile({city_latitude: null}))).toBeUndefined()
    expect(getLookingForLocation(undefined)).toBeUndefined()
  })
})
