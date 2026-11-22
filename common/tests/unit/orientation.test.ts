import {ORIENTATION_CHOICES} from 'common/choices'
import {normalizeOrientations} from 'common/orientation'

describe('normalizeOrientations', () => {
  it('leaves the seven current values alone', () => {
    const current = Object.values(ORIENTATION_CHOICES)
    expect(current).toHaveLength(7)
    expect(normalizeOrientations(current)).toEqual(current)
  })

  it('folds old values onto bisexual and asexual, without duplicates', () => {
    expect(normalizeOrientations(['pansexual', 'bisexual', 'heteroflexible'])).toEqual(['bisexual'])
    expect(normalizeOrientations(['gray-asexual', 'queer', 'aceflux'])).toEqual([
      'asexual',
      'queer',
    ])
  })

  it('drops questioning and the romantic orientations', () => {
    expect(normalizeOrientations(['straight', 'demiromantic', 'questioning'])).toEqual(['straight'])
    expect(normalizeOrientations(['aroflux'])).toEqual([])
  })

  it('passes unknown values through', () => {
    expect(normalizeOrientations(['toString', 'gay'])).toEqual(['toString', 'gay'])
  })
})
