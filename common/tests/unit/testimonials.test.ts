import {
  getTestimonialDraftError,
  getTestimonialExcerptError,
  isPubliclyVisible,
  MAX_TESTIMONIAL_BODY_LENGTH,
  MAX_TESTIMONIAL_EXCERPT_LENGTH,
  MAX_TESTIMONIAL_HEADLINE_LENGTH,
  MIN_TESTIMONIAL_BODY_LENGTH,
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
