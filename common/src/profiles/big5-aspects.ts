/**
 * The two aspects of each Big Five trait, from the Big Five Aspect Scales (DeYoung, Quilty and
 * Peterson, 2007): the level between the five traits and their many narrow facets.
 *
 * Each is a column of `profiles`, 0–100 like the traits and null when not answered. They are part of
 * the `big5` field (`common/src/profiles/visibility.ts`) and share its audience. They are shown on
 * the profile and nowhere else: no filter, and no part in the compatibility score
 * (docs/product-principles.md, "Matching on personality types").
 *
 * Each aspect is a score of its own, as the test the profile form links to reports it: the two of a
 * trait need not average to it, so a member copies their results as they are, one aspect or both.
 * (An exact average was tried and dropped, Martin, 2026-12-29: real results rarely fit it.) The one
 * rule left is that a trait comes first: the form offers a trait's aspects once the trait has a
 * score, and an aspect is shown only under a trait that has one. The database and the API schema
 * hold each column to 0–100 and nothing more.
 */
export const BIG5_ASPECTS = {
  big5_openness: ['big5_aspect_intellect', 'big5_aspect_openness'],
  big5_conscientiousness: ['big5_aspect_industriousness', 'big5_aspect_orderliness'],
  big5_extraversion: ['big5_aspect_enthusiasm', 'big5_aspect_assertiveness'],
  big5_agreeableness: ['big5_aspect_compassion', 'big5_aspect_politeness'],
  big5_neuroticism: ['big5_aspect_withdrawal', 'big5_aspect_volatility'],
} as const

export type Big5TraitKey = keyof typeof BIG5_ASPECTS
export type Big5AspectKey = (typeof BIG5_ASPECTS)[Big5TraitKey][number]

/** The ten columns, in the order of the traits (OCEAN). */
export const BIG5_ASPECT_KEYS = Object.values(BIG5_ASPECTS).flat() as Big5AspectKey[]

/** The English names, which are also the fallbacks of the `profile.<column>` translation keys. */
export const BIG5_ASPECT_LABELS: Record<Big5AspectKey, string> = {
  big5_aspect_intellect: 'Intellect',
  // The scale calls this aspect "Openness", the name the trait above it already has on the profile.
  big5_aspect_openness: 'Aesthetic openness',
  big5_aspect_industriousness: 'Industriousness',
  big5_aspect_orderliness: 'Orderliness',
  big5_aspect_enthusiasm: 'Enthusiasm',
  big5_aspect_assertiveness: 'Assertiveness',
  big5_aspect_compassion: 'Compassion',
  big5_aspect_politeness: 'Politeness',
  big5_aspect_withdrawal: 'Withdrawal',
  big5_aspect_volatility: 'Volatility',
}

/**
 * The ten aspect columns to write: an aspect is kept when its trait has a score and it is itself a
 * whole number from 0 to 100, alone or with the other of its pair, and emptied otherwise.
 */
export function normalizeBig5Aspects(
  profile: Partial<Record<Big5TraitKey | Big5AspectKey, unknown>>,
): Record<Big5AspectKey, number | null> {
  const result = {} as Record<Big5AspectKey, number | null>
  const isScore = (value: unknown): value is number =>
    typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 100
  for (const trait of Object.keys(BIG5_ASPECTS) as Big5TraitKey[]) {
    const hasTrait = typeof profile[trait] === 'number'
    for (const aspect of BIG5_ASPECTS[trait]) {
      const value = profile[aspect]
      result[aspect] = hasTrait && isScore(value) ? value : null
    }
  }
  return result
}
