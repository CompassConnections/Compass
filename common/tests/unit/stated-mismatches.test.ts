import {type ScoringProfile} from 'common/profiles/compatibility-util'
import {statedMismatches} from 'common/profiles/stated-mismatches'

// Where the two profiles of a first message differ on what each member stated
// (docs/first-messages.md). Only what was filled in can differ: a blank says nothing.
const profile = (overrides: Partial<ScoringProfile> = {}) =>
  ({
    gender: null,
    pref_gender: null,
    age: null,
    pref_age_min: null,
    pref_age_max: null,
    pref_relation_styles: null,
    pref_romantic_styles: null,
    wants_kids_strength: null,
    city_latitude: null,
    city_longitude: null,
    pref_max_distance: null,
    ...overrides,
  }) as ScoringProfile

describe('statedMismatches', () => {
  it('finds nothing between two blank profiles', () => {
    expect(statedMismatches(profile(), profile())).toEqual([])
  })

  it('names the writer’s age when it is outside the range the other member gave', () => {
    const jamie = profile({pref_age_min: 24, pref_age_max: 36})
    expect(statedMismatches(profile({age: 43}), jamie)).toEqual([
      {key: 'age', age: 43, min: 24, max: 36},
    ])
    expect(statedMismatches(profile({age: 21}), jamie)).toEqual([
      {key: 'age', age: 21, min: 24, max: 36},
    ])
    expect(statedMismatches(profile({age: 24}), jamie)).toEqual([])
    expect(statedMismatches(profile({age: 36}), jamie)).toEqual([])
  })

  it('reads one direction only: the writer’s own range is their business', () => {
    const writer = profile({age: 30, pref_age_min: 40, pref_age_max: 50})
    expect(statedMismatches(writer, profile({age: 25}))).toEqual([])
  })

  it('says nothing when the age or the range is not known to the reader', () => {
    expect(statedMismatches(profile(), profile({pref_age_min: 24, pref_age_max: 36}))).toEqual([])
    expect(statedMismatches(profile({age: 43}), profile())).toEqual([])
  })

  it('reads the form’s top age as no upper limit', () => {
    const open = profile({pref_age_min: 30, pref_age_max: 100})
    expect(statedMismatches(profile({age: 25}), open)).toEqual([
      {key: 'age', age: 25, min: 30, max: null},
    ])
    expect(statedMismatches(profile({age: 70}), open)).toEqual([])
  })

  it('includes the dealbreakers of the score, before the age', () => {
    // He wants no children and she does, both looking for a relationship; and he is past her range.
    const writer = profile({
      age: 43,
      gender: 'male',
      pref_gender: ['female'],
      pref_relation_styles: ['relationship'],
      wants_kids_strength: 0,
    })
    const recipient = profile({
      age: 33,
      gender: 'female',
      pref_gender: ['male'],
      pref_relation_styles: ['relationship', 'friendship'],
      wants_kids_strength: 4,
      pref_age_min: 24,
      pref_age_max: 36,
    })
    expect(statedMismatches(writer, recipient)).toEqual([
      {key: 'wants_kids'},
      {key: 'age', age: 43, min: 24, max: 36},
    ])
  })

  describe('distance', () => {
    const PARIS = {city_latitude: 48.8566, city_longitude: 2.3522}
    const LYON = {city_latitude: 45.764, city_longitude: 4.8357}
    const PHOENIX = {city_latitude: 33.4484, city_longitude: -112.074}

    it('names how far the writer lives when it is past the maximum the other member gave', () => {
      const [mismatch] = statedMismatches(
        profile(PHOENIX),
        profile({...PARIS, pref_max_distance: 100}),
      )
      expect(mismatch).toMatchObject({key: 'distance', max: 100})
      expect((mismatch as {miles: number}).miles).toBeGreaterThan(4000)
    })

    it('says nothing inside that maximum', () => {
      // Paris to Lyon is about 240 miles.
      expect(statedMismatches(profile(LYON), profile({...PARIS, pref_max_distance: 250}))).toEqual(
        [],
      )
      expect(
        statedMismatches(profile(LYON), profile({...PARIS, pref_max_distance: 100})),
      ).toMatchObject([{key: 'distance', max: 100}])
    })

    it('says nothing when the other member gave no maximum, however far', () => {
      expect(statedMismatches(profile(PHOENIX), profile(PARIS))).toEqual([])
    })

    it('reads one direction only: the writer’s own maximum is their business', () => {
      expect(
        statedMismatches(profile({...PHOENIX, pref_max_distance: 100}), profile(PARIS)),
      ).toEqual([])
    })

    it('says nothing when either side has no coordinates', () => {
      const capped = profile({...PARIS, pref_max_distance: 100})
      expect(statedMismatches(profile(), capped)).toEqual([])
      expect(statedMismatches(profile(PHOENIX), profile({pref_max_distance: 100}))).toEqual([])
    })
  })

  it('names a gender the other member is not looking for', () => {
    const writer = profile({gender: 'male', pref_gender: ['female']})
    const recipient = profile({gender: 'female', pref_gender: ['female']})
    expect(statedMismatches(writer, recipient)).toEqual([{key: 'gender'}])
  })

  it('says so when it is only that trans people were not included, and by whom', () => {
    const transWoman = profile({gender: 'trans-woman', pref_gender: ['male']})
    const man = profile({gender: 'male', pref_gender: ['female']})
    expect(statedMismatches(transWoman, man)).toEqual([
      {key: 'gender', transLeftOutBy: 'recipient', transGender: 'trans-woman'},
    ])
    expect(statedMismatches(man, transWoman)).toEqual([
      {key: 'gender', transLeftOutBy: 'writer', transGender: 'trans-woman'},
    ])
    // Included: no mismatch at all.
    const open = profile({gender: 'male', pref_gender: ['female', 'trans-woman']})
    expect(statedMismatches(transWoman, open)).toEqual([])
    // Looking for men: her gender is not the one sought, trans or not.
    const gay = profile({gender: 'male', pref_gender: ['male']})
    expect(statedMismatches(transWoman, gay)).toEqual([{key: 'gender'}])
  })
})
