import {GENDERS, INVERTED_GENDERS} from 'common/choices'
import {
  canBeTrans,
  collapseTransGenders,
  convertGender,
  convertGenderPlural,
  joinGender,
  normalizeGender,
  normalizeGenders,
  splitGender,
} from 'common/gender'

describe('normalizeGender', () => {
  it('leaves the five current values alone', () => {
    for (const gender of Object.values(GENDERS)) expect(normalizeGender(gender)).toBe(gender)
  })

  it('folds non-binary subtypes onto non-binary', () => {
    expect(normalizeGender('agender')).toBe('non-binary')
    expect(normalizeGender('two-spirit')).toBe('non-binary')
    expect(normalizeGender('other')).toBe('non-binary')
  })

  it('folds the old transfeminine / transmasculine onto non-binary', () => {
    expect(normalizeGender('transfeminine')).toBe('non-binary')
    expect(normalizeGender('transmasculine')).toBe('non-binary')
  })

  it('returns null for old values that do not say which of them applies', () => {
    expect(normalizeGender('transgender')).toBeNull()
    expect(normalizeGender('intersex')).toBeNull()
  })

  it('passes through blanks and unknown values', () => {
    expect(normalizeGender(null)).toBeNull()
    expect(normalizeGender(undefined)).toBeUndefined()
    expect(normalizeGender('')).toBe('')
    expect(normalizeGender('toString')).toBe('toString')
  })
})

describe('normalizeGenders', () => {
  it('maps, drops what cannot be mapped and removes duplicates, keeping the order', () => {
    expect(
      normalizeGenders(['male', 'trans-man', 'transgender', 'genderqueer', 'agender']),
    ).toEqual(['male', 'trans-man', 'non-binary'])
  })
})

describe('splitGender / joinGender', () => {
  it('reads the trans pair as woman / man with the box ticked', () => {
    expect(splitGender('trans-woman')).toEqual({base: 'female', trans: true})
    expect(splitGender('trans-man')).toEqual({base: 'male', trans: true})
    expect(splitGender('female')).toEqual({base: 'female', trans: false})
    expect(splitGender('non-binary')).toEqual({base: 'non-binary', trans: false})
    expect(splitGender(null)).toEqual({base: null, trans: false})
  })

  it('round-trips every stored value', () => {
    for (const gender of Object.values(GENDERS)) {
      const {base, trans} = splitGender(gender)
      expect(joinGender(base, trans)).toBe(gender)
    }
  })

  it('ignores the box where it does not apply', () => {
    expect(joinGender('non-binary', true)).toBe('non-binary')
    expect(joinGender('', true)).toBe('')
    expect(joinGender(null, true)).toBeNull()
    expect(canBeTrans('female')).toBe(true)
    expect(canBeTrans('non-binary')).toBe(false)
    expect(canBeTrans(undefined)).toBe(false)
  })
})

describe('gender labels', () => {
  it('words the trans pair as the base gender with "(trans)" after it', () => {
    expect(convertGender('trans-woman')).toBe('woman (trans)')
    expect(convertGender('trans-man')).toBe('man (trans)')
    expect(convertGenderPlural('trans-woman')).toBe('women (trans)')
    expect(convertGenderPlural('trans-man')).toBe('men (trans)')
    expect(INVERTED_GENDERS['trans-woman']).toBe('Woman (trans)')
    expect(INVERTED_GENDERS['trans-man']).toBe('Man (trans)')
  })
})

describe('collapseTransGenders', () => {
  it('merges a gender with its trans counterpart, keeping the order', () => {
    expect(collapseTransGenders(['trans-woman', 'male', 'female', 'non-binary'])).toEqual([
      {gender: 'male', includingTrans: false},
      {gender: 'female', includingTrans: true},
      {gender: 'non-binary', includingTrans: false},
    ])
  })

  it('leaves a trans option on its own alone', () => {
    expect(collapseTransGenders(['female', 'trans-man'])).toEqual([
      {gender: 'female', includingTrans: false},
      {gender: 'trans-man', includingTrans: false},
    ])
  })
})
