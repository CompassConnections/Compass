import {DRINKS_FREQUENCIES, drinksFrequency} from 'common/drinks'

describe('drinksFrequency', () => {
  it('reads each stored value back as its own frequency', () => {
    for (const f of DRINKS_FREQUENCIES) expect(drinksFrequency(f.perMonth)?.key).toBe(f.key)
  })

  it('is undefined when there is no answer', () => {
    expect(drinksFrequency(null)).toBeUndefined()
    expect(drinksFrequency(undefined)).toBeUndefined()
  })

  it('reads a number from before the form changed as the nearest frequency', () => {
    expect(drinksFrequency(2)?.key).toBe('monthly')
    expect(drinksFrequency(3)?.key).toBe('weekly')
    expect(drinksFrequency(5)?.key).toBe('weekly')
    expect(drinksFrequency(7)?.key).toBe('twice_weekly')
    expect(drinksFrequency(11)?.key).toBe('three_plus_weekly')
    expect(drinksFrequency(40)?.key).toBe('three_plus_weekly')
  })

  it('sends a tie to the lower frequency', () => {
    expect(drinksFrequency(6)?.key).toBe('weekly')
    expect(drinksFrequency(10)?.key).toBe('twice_weekly')
  })

  it('keeps "never" for an exact zero only', () => {
    expect(drinksFrequency(0)?.key).toBe('never')
    expect(drinksFrequency(1)?.key).toBe('monthly')
  })
})
