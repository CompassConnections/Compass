import {
  averageFreeTextWords,
  FREE_TEXT_CHARS_PER_WORD,
  FREE_TEXT_PROFILE_FIELDS,
} from 'common/stats'

describe('averageFreeTextWords', () => {
  it('turns an average length in characters into words, to the nearest ten', () => {
    expect(averageFreeTextWords(1200)).toBe(200)
    expect(averageFreeTextWords(1124)).toBe(190)
    expect(averageFreeTextWords(1110)).toBe(190)
    expect(averageFreeTextWords(1109)).toBe(180)
  })

  it('is zero for no text, so the home page can leave the number out', () => {
    expect(averageFreeTextWords(0)).toBe(0)
    expect(averageFreeTextWords(20)).toBe(0)
  })

  // The estimate may fall short of what members wrote, never go over: English prose runs at five
  // to six characters a word with its space.
  it('does not count more words than were written', () => {
    const text =
      "I'm a nurse, finishing a degree in public health in the evenings, because I want to work on what keeps people out of hospital in the first place."
    const written = text.split(/\s+/).length
    expect(text.length / FREE_TEXT_CHARS_PER_WORD).toBeLessThanOrEqual(written)
  })
})

describe('FREE_TEXT_PROFILE_FIELDS', () => {
  it('counts the headline and the free lines, and no field twice', () => {
    expect(FREE_TEXT_PROFILE_FIELDS).toEqual(
      expect.arrayContaining([
        'headline',
        'religious_beliefs',
        'gender_details',
        'accessibility_notes',
      ]),
    )
    expect(new Set(FREE_TEXT_PROFILE_FIELDS).size).toBe(FREE_TEXT_PROFILE_FIELDS.length)
  })

  // The bio is counted by `bio_length`, in the query: listing its columns here would count it twice.
  it('leaves the bio to bio_length', () => {
    expect(FREE_TEXT_PROFILE_FIELDS.some((f) => f.startsWith('bio'))).toBe(false)
  })
})
