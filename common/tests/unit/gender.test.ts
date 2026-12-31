import {profileSchema} from 'common/api/zod-types'
import {GENDERS, INVERTED_GENDERS} from 'common/choices'
import {
  canBeTrans,
  canIncludeTrans,
  collapseTransGenders,
  convertGender,
  convertGenderPlural,
  INCLUDING_TRANS_FALLBACK,
  joinGender,
  joinGenders,
  MAX_PRONOUNS_LENGTH,
  normalizeGender,
  normalizeGenders,
  splitGender,
  splitGenders,
  transLeftOut,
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

// Who a member wants to meet, and the search's gender filter: three options and a "Trans too" switch.
describe('splitGenders / joinGenders', () => {
  it('reads Women as off, and Women with the trans pair as on', () => {
    expect(splitGenders(['female'])).toEqual({bases: ['female'], trans: false, exact: true})
    expect(splitGenders(['female', 'trans-woman'])).toEqual({
      bases: ['female'],
      trans: true,
      exact: true,
    })
    expect(splitGenders([])).toEqual({bases: [], trans: false, exact: true})
  })

  it('does not mind the order the values were stored in', () => {
    expect(splitGenders(['female', 'male', 'trans-woman', 'non-binary', 'trans-man'])).toEqual({
      bases: ['female', 'male', 'non-binary'],
      trans: true,
      exact: true,
    })
  })

  it('flags what one switch cannot say', () => {
    // Only trans women.
    expect(splitGenders(['trans-woman']).exact).toBe(false)
    // On for women, off for men.
    expect(splitGenders(['female', 'trans-woman', 'male']).exact).toBe(false)
    expect(splitGenders(['female', 'trans-man']).exact).toBe(false)
  })

  it('adds the trans counterpart of each of Women and Men, right after it', () => {
    expect(joinGenders(['male'], false)).toEqual(['male'])
    expect(joinGenders(['male'], true)).toEqual(['male', 'trans-man'])
    expect(joinGenders(['female', 'non-binary', 'male'], true)).toEqual([
      'female',
      'trans-woman',
      'non-binary',
      'male',
      'trans-man',
    ])
    expect(joinGenders(['non-binary'], true)).toEqual(['non-binary'])
  })

  it('survives a round trip', () => {
    for (const genders of [['female'], ['male', 'trans-man'], ['non-binary', 'female']]) {
      const {bases, trans} = splitGenders(genders)
      expect(joinGenders(bases, trans)).toEqual(genders)
    }
  })

  it('offers the switch only next to Women or Men', () => {
    expect(canIncludeTrans([])).toBe(false)
    expect(canIncludeTrans(['non-binary'])).toBe(false)
    expect(canIncludeTrans(['non-binary', 'male'])).toBe(true)
  })
})

describe('transLeftOut', () => {
  it('names the trans gender a preference leaves out while naming its base', () => {
    expect(transLeftOut(['female'], 'trans-woman')).toBe('trans-woman')
    expect(transLeftOut(['female', 'male'], 'trans-man')).toBe('trans-man')
  })

  it('is null when they are included, not named at all, or nothing was stated', () => {
    expect(transLeftOut(['female', 'trans-woman'], 'trans-woman')).toBeNull()
    expect(transLeftOut(['male'], 'trans-woman')).toBeNull()
    expect(transLeftOut([], 'trans-woman')).toBeNull()
    expect(transLeftOut(null, 'trans-woman')).toBeNull()
    expect(transLeftOut(['male'], 'female')).toBeNull()
    expect(transLeftOut(['female'], null)).toBeNull()
  })
})

it('names both words when a gender is sought with its trans counterpart', () => {
  expect(INCLUDING_TRANS_FALLBACK.replace('{gender}', 'women')).toBe('women (cis and trans)')
})

describe('pronouns in the profile schema', () => {
  const parse = (pronouns: unknown) => profileSchema.partial().safeParse({pronouns})

  it('trims what was typed and stores an empty box as no answer', () => {
    expect(parse(' she/her ').data?.pronouns).toBe('she/her')
    expect(parse('   ').data?.pronouns).toBeNull()
    expect(parse(null).data?.pronouns).toBeNull()
  })

  it('refuses more than the column takes', () => {
    expect(parse('x'.repeat(MAX_PRONOUNS_LENGTH)).success).toBe(true)
    expect(parse('x'.repeat(MAX_PRONOUNS_LENGTH + 1)).success).toBe(false)
  })
})
