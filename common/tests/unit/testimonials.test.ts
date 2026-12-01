import {
  getTestimonialDraftError,
  getTestimonialExcerptError,
  isPubliclyVisible,
  localizeTestimonial,
  MAX_TESTIMONIAL_BODY_LENGTH,
  MAX_TESTIMONIAL_EXCERPT_LENGTH,
  MAX_TESTIMONIAL_HEADLINE_LENGTH,
  MIN_TESTIMONIAL_BODY_LENGTH,
  normalizeTestimonialExcerpt,
  TESTIMONIAL_STATUSES,
} from 'common/testimonials/testimonials'

const bodyOfLength = (n: number) => 'a'.repeat(n)

describe('getTestimonialDraftError', () => {
  it('rejects a body below the minimum', () => {
    expect(getTestimonialDraftError({body: 'Great app!'})).toBe('too_short')
  })

  it('accepts a body exactly at the minimum', () => {
    expect(getTestimonialDraftError({body: bodyOfLength(MIN_TESTIMONIAL_BODY_LENGTH)})).toBeNull()
  })

  it('measures the trimmed body, so whitespace cannot pad it to the minimum', () => {
    const almost = bodyOfLength(MIN_TESTIMONIAL_BODY_LENGTH - 1)
    expect(getTestimonialDraftError({body: `   ${almost}   `})).toBe('too_short')
  })

  it('rejects a body over the maximum', () => {
    expect(getTestimonialDraftError({body: bodyOfLength(MAX_TESTIMONIAL_BODY_LENGTH + 1)})).toBe(
      'too_long',
    )
  })

  it('rejects an over-long headline even when the body is fine', () => {
    expect(
      getTestimonialDraftError({
        body: bodyOfLength(MIN_TESTIMONIAL_BODY_LENGTH),
        headline: 'h'.repeat(MAX_TESTIMONIAL_HEADLINE_LENGTH + 1),
      }),
    ).toBe('headline_too_long')
  })

  it('treats a missing headline as valid', () => {
    const body = bodyOfLength(MIN_TESTIMONIAL_BODY_LENGTH)
    expect(getTestimonialDraftError({body, headline: null})).toBeNull()
    expect(getTestimonialDraftError({body})).toBeNull()
  })
})

describe('isPubliclyVisible', () => {
  it('publishes approved and nothing else', () => {
    const visible = TESTIMONIAL_STATUSES.filter(isPubliclyVisible)
    expect(visible).toEqual(['approved'])
  })
})

describe('getTestimonialExcerptError', () => {
  const body = [
    'Reading the typical profile on other apps feels like placeholder text that could be true of anyone.',
    '',
    'The experience here is very different. There are not many people in my region yet. We are not all compatible, but there is a lot more effort going in than elsewhere.',
  ].join('\n')

  it('accepts sentences copied from the testimonial', () => {
    expect(
      getTestimonialExcerptError(body, 'We are not all compatible, but there is a lot more effort'),
    ).toBeNull()
  })

  it('accepts a passage that runs across a paragraph break', () => {
    expect(
      getTestimonialExcerptError(
        body,
        'placeholder text that could be true of anyone. The experience here is very different.',
      ),
    ).toBeNull()
  })

  it('accepts passages with a marked cut between them', () => {
    expect(
      getTestimonialExcerptError(
        body,
        'The experience here is very different. […] We are not all compatible, but there is a lot more effort going in than elsewhere.',
      ),
    ).toBeNull()
  })

  it('refuses words the member did not write', () => {
    expect(
      getTestimonialExcerptError(
        body,
        'The experience here is wonderful and everyone should join.',
      ),
    ).toBe('not_verbatim')
    // One changed word is enough.
    expect(
      getTestimonialExcerptError(body, 'The experience here is completely different. […] effort'),
    ).toBe('not_verbatim')
  })

  it('refuses an unmarked cut', () => {
    expect(
      getTestimonialExcerptError(
        body,
        'The experience here is very different. We are not all compatible, but there is a lot more effort',
      ),
    ).toBe('not_verbatim')
  })

  it('refuses passages put in another order than the member wrote them', () => {
    expect(
      getTestimonialExcerptError(
        body,
        'We are not all compatible, but there is a lot more effort […] The experience here is very different.',
      ),
    ).toBe('not_verbatim')
  })

  it('refuses a cut mark with nothing on one side of it', () => {
    expect(
      getTestimonialExcerptError(body, '[…] We are not all compatible, but there is a lot more'),
    ).toBe('not_verbatim')
  })

  it('holds the excerpt to its lengths', () => {
    expect(getTestimonialExcerptError(body, 'very different.')).toBe('too_short')
    const long = 'a'.repeat(MAX_TESTIMONIAL_EXCERPT_LENGTH + 1)
    expect(getTestimonialExcerptError(long, long)).toBe('too_long')
  })
})

describe('normalizeTestimonialExcerpt', () => {
  it('turns three typed full stops into the cut mark', () => {
    expect(normalizeTestimonialExcerpt('One. [...] two')).toBe('One. […] two')
    expect(normalizeTestimonialExcerpt('One. [ ... ] two. [...] three')).toBe(
      'One. […] two. […] three',
    )
  })

  it('trims, and leaves the cut mark and other brackets alone', () => {
    expect(normalizeTestimonialExcerpt('  One. […] two  ')).toBe('One. […] two')
    expect(normalizeTestimonialExcerpt('[sic] and ...')).toBe('[sic] and ...')
  })
})

describe('getTestimonialExcerptError: quoting liberties', () => {
  const body = `Reading the typical profile on other apps feels like I'm reading placeholder text that could be true of anyone.

The experience here on Compass is very different. Although there aren't many people registered in my region yet (SE England, UK), the profiles I've seen on Compass all seem to be by bright, intelligent, motivated people.

This is a dating app/site as I would want it to exist, and I hope that it gets the weight of numbers it needs to succeed.`

  it('lets a passage capitalise its first letter, and the excerpt end with a full stop', () => {
    expect(
      getTestimonialExcerptError(
        body,
        "Reading the typical profile on other apps feels like I'm reading placeholder text that could be true of anyone. […] The profiles I've seen on Compass all seem to be by bright, intelligent, motivated people. This is a dating app/site as I would want it to exist.",
      ),
    ).toBeNull()
  })

  it('lets a passage that starts a sentence begin in lower case', () => {
    expect(
      getTestimonialExcerptError(body, 'the experience here on Compass is very different.'),
    ).toBeNull()
  })

  it('still refuses a changed letter past the first, or an added full stop mid-excerpt', () => {
    expect(
      getTestimonialExcerptError(
        body,
        'The Experience here on Compass is very different. Although there',
      ),
    ).toBe('not_verbatim')
    expect(
      getTestimonialExcerptError(
        body,
        'This is a dating app/site as I would want it to exist. […] the weight of numbers it needs to succeed.',
      ),
    ).toBe('not_verbatim')
  })

  it('still refuses words that are not there, even with the closing full stop', () => {
    expect(
      getTestimonialExcerptError(
        body,
        'This is a dating app/site as I would always want it to exist.',
      ),
    ).toBe('not_verbatim')
  })
})

describe('localizeTestimonial', () => {
  const original = {
    body: 'The profiles here are long. People read them before they write.',
    headline: 'Early days',
    homeExcerpt: 'The profiles here are long.',
  }
  const french = {
    body: 'Les profils sont longs ici. Les gens les lisent avant d’écrire.',
    headline: 'C’est le début',
    homeExcerpt: 'Les profils sont longs ici.',
  }

  it('shows the translation to a reader in its language', () => {
    expect(localizeTestimonial({...original, translations: {fr: french}}, 'fr')).toEqual({
      ...french,
      translated: true,
      excerptTranslated: true,
    })
  })

  it('shows what the member wrote where the language has no translation', () => {
    const untranslated = {...original, translated: false, excerptTranslated: false}
    expect(localizeTestimonial({...original, translations: {fr: french}}, 'de')).toEqual(
      untranslated,
    )
    expect(localizeTestimonial({...original, translations: {fr: french}}, 'en')).toEqual(
      untranslated,
    )
    expect(localizeTestimonial({...original, translations: {}}, 'fr')).toEqual(untranslated)
  })

  it('reads a testimonial from a page built before translations existed', () => {
    expect(localizeTestimonial(original, 'fr').translated).toBe(false)
  })

  it('keeps the original headline and excerpt a translation leaves out', () => {
    const translations = {fr: {body: french.body, headline: null, homeExcerpt: null}}
    expect(localizeTestimonial({...original, translations}, 'fr')).toEqual({
      body: french.body,
      headline: original.headline,
      homeExcerpt: original.homeExcerpt,
      translated: true,
      excerptTranslated: false,
    })
  })

  it('gives no excerpt to a testimonial that has none, whatever its translation holds', () => {
    const localized = localizeTestimonial(
      {...original, homeExcerpt: null, translations: {fr: french}},
      'fr',
    )
    expect(localized.homeExcerpt).toBeNull()
    expect(localized.excerptTranslated).toBe(false)
  })

  it('ignores a translation with an empty body', () => {
    const translations = {fr: {...french, body: '  '}}
    expect(localizeTestimonial({...original, translations}, 'fr').translated).toBe(false)
  })
})
