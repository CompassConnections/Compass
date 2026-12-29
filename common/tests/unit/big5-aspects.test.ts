import {BIG5_ASPECT_KEYS, normalizeBig5Aspects} from 'common/profiles/big5-aspects'

describe('normalizeBig5Aspects', () => {
  const empty = Object.fromEntries(BIG5_ASPECT_KEYS.map((key) => [key, null]))

  it('keeps a pair under its trait, whatever the two average to', () => {
    expect(
      normalizeBig5Aspects({
        big5_extraversion: 64,
        big5_aspect_enthusiasm: 70,
        big5_aspect_assertiveness: 59,
      }),
    ).toEqual({...empty, big5_aspect_enthusiasm: 70, big5_aspect_assertiveness: 59})
  })

  it('keeps one aspect alone', () => {
    expect(normalizeBig5Aspects({big5_extraversion: 60, big5_aspect_enthusiasm: 75})).toEqual({
      ...empty,
      big5_aspect_enthusiasm: 75,
    })
  })

  it('keeps the ends of the scale', () => {
    expect(
      normalizeBig5Aspects({
        big5_openness: 50,
        big5_aspect_intellect: 0,
        big5_aspect_openness: 100,
      }),
    ).toEqual({...empty, big5_aspect_intellect: 0, big5_aspect_openness: 100})
  })

  it('empties the aspects of a trait that has no score', () => {
    expect(
      normalizeBig5Aspects({big5_aspect_enthusiasm: 70, big5_aspect_assertiveness: 50}),
    ).toEqual(empty)
    expect(
      normalizeBig5Aspects({
        big5_extraversion: null,
        big5_aspect_enthusiasm: 70,
        big5_aspect_assertiveness: 50,
      }),
    ).toEqual(empty)
  })

  it('empties an aspect that is not a score, and keeps the other', () => {
    expect(
      normalizeBig5Aspects({
        big5_extraversion: 60,
        big5_aspect_enthusiasm: '70',
        big5_aspect_assertiveness: 50,
      }),
    ).toEqual({...empty, big5_aspect_assertiveness: 50})
    expect(
      normalizeBig5Aspects({
        big5_extraversion: 60,
        big5_aspect_enthusiasm: 130,
        big5_aspect_assertiveness: -10,
      }),
    ).toEqual(empty)
    expect(
      normalizeBig5Aspects({
        big5_extraversion: 60,
        big5_aspect_enthusiasm: 70.5,
        big5_aspect_assertiveness: 50,
      }),
    ).toEqual({...empty, big5_aspect_assertiveness: 50})
  })

  it('judges each trait on its own', () => {
    expect(
      normalizeBig5Aspects({
        big5_openness: 80,
        big5_aspect_intellect: 90,
        big5_aspect_openness: 70,
        big5_aspect_withdrawal: 50,
        big5_aspect_volatility: 50,
      }),
    ).toEqual({...empty, big5_aspect_intellect: 90, big5_aspect_openness: 70})
  })
})
