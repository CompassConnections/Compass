import {Profile} from 'common/profiles/profile'
import {
  IMPACT_GIVING_CHOICES,
  type ImpactPath,
  type SpaceSlug,
  VEGAN_ACTIVISM_CHOICES,
  VEGAN_REASON_CHOICES,
  VEGAN_SCOPE_CHOICES,
  yearsSince,
} from 'common/spaces'
import {invert} from 'lodash'

/**
 * The words for spaces and their profile fields, as pure functions of a translator: used by
 * components, and by the profile's detail rows and exports, which are not components.
 */
type T = (key: string, fallback: string, params?: Record<string, any>) => string

/** "Vegan space", "Impact space": how a space is named in the navigation, on a profile, in settings. */
export const spaceName = (space: SpaceSlug, t: T) =>
  space === 'vegan'
    ? t('spaces.vegan.name', 'Vegan space')
    : t('spaces.impact.name', 'Impact space')

/** With the article, for a sentence: "the Vegan space". */
export const theSpaceName = (space: SpaceSlug, t: T) =>
  space === 'vegan'
    ? t('spaces.vegan.the_name', 'the Vegan space')
    : t('spaces.impact.the_name', 'the Impact space')

/**
 * A path as a member reads it of someone else: one word, for a card or a label.
 *
 * The time path is "Volunteering", not "Time" (2026-12-03): alone on a card, "Time" said nothing to
 * a reader who did not already know the four paths. The member still picks it as "Through my time".
 */
export const pathLabel = (path: ImpactPath, t: T) =>
  path === 'work'
    ? t('spaces.path.work.label', 'Work')
    : path === 'giving'
      ? t('spaces.path.giving.label', 'Giving')
      : path === 'time'
        ? t('spaces.path.time.label', 'Volunteering')
        : t('spaces.path.preparing.label', 'Preparing')

/**
 * What a path means, in a sentence that holds for the member picking it and for a reader of someone
 * else's card. Three of the four are the help under the tick box; the giving one says "I" there, so
 * a card has its own.
 */
export const pathAbout = (path: ImpactPath, t: T, of: 'me' | 'them' = 'them') =>
  path === 'work'
    ? t('spaces.path.work.help', 'A job or career chosen for what it does for others.')
    : path === 'giving'
      ? of === 'me'
        ? t('spaces.path.giving.help', 'A standing commitment to give a share of what I earn.')
        : t('spaces.path.giving.about', 'A standing commitment to give a share of what they earn.')
      : path === 'time'
        ? t(
            'spaces.path.time.help',
            'Regular unpaid work: volunteering, organising, running a project.',
          )
        : t(
            'spaces.path.preparing.help',
            'Studying, changing career or learning how to help, and not there yet.',
          )

const REASON_LABELS = invert(VEGAN_REASON_CHOICES)
const ACTIVISM_LABELS = invert(VEGAN_ACTIVISM_CHOICES)
const SCOPE_LABELS = invert(VEGAN_SCOPE_CHOICES)
const GIVING_LABELS = invert(IMPACT_GIVING_CHOICES)

export const veganReasonLabel = (value: string, t: T) =>
  t(`spaces.vegan.reason.${value}`, REASON_LABELS[value] ?? value)
export const veganActivismLabel = (value: string, t: T) =>
  t(`spaces.vegan.activism.${value}`, ACTIVISM_LABELS[value] ?? value)
export const veganScopeLabel = (value: string, t: T) =>
  t(`spaces.vegan.scope.${value}`, SCOPE_LABELS[value] ?? value)
export const impactGivingLabel = (value: string, t: T) =>
  t(`spaces.impact.giving.${value}`, GIVING_LABELS[value] ?? value)

/** "Vegan for 6 years"; "Vegan since this year" in the first one. */
export const veganForText = (since: number | null | undefined, t: T) => {
  const years = yearsSince(since)
  if (years === undefined) return undefined
  if (years === 0) return t('spaces.vegan.since_this_year', 'Vegan since this year')
  return years === 1
    ? t('spaces.vegan.for_one_year', 'Vegan for 1 year')
    : t('spaces.vegan.for_years', 'Vegan for {n} years', {n: years})
}

export const impactForText = (since: number | null | undefined, t: T) => {
  const years = yearsSince(since)
  if (years === undefined) return undefined
  if (years === 0) return t('spaces.impact.since_this_year', 'since this year')
  return years === 1
    ? t('spaces.impact.for_one_year', 'for 1 year')
    : t('spaces.impact.for_years', 'for {n} years', {n: years})
}

/**
 * What a card leads with inside a space, in place of the bio excerpt (docs/spaces.md §8.1): a short
 * line of facts, then the member's own words about it. Either may be missing; with no words of their
 * own the card falls back to the bio.
 *
 * The Impact paths come as a list beside the facts, not inside them (2026-12-03): the card draws
 * each with its icon. As one line of text ("Work", "Work, time") above the bio, it read as the
 * bio's heading.
 */
export const spaceCardText = (
  profile: Profile,
  space: SpaceSlug,
  t: T,
): {paths: ImpactPath[]; facts: string; words: string | undefined} => {
  if (space === 'vegan') {
    const reasons = (profile.vegan_reasons ?? []).map((r) => veganReasonLabel(r, t))
    const facts = [veganForText(profile.vegan_since, t), ...reasons].filter(Boolean)
    return {paths: [], facts: facts.join(', '), words: profile.diet_details?.trim() || undefined}
  }
  const membership = profile.spaces?.find((s) => s.space === 'impact')
  // One line in sentence case: "Giving, preparing, for 4 years".
  // const paths = (membership?.paths ?? [])
  //   .map((p, i) => (i === 0 ? pathLabel(p, t) : pathLabel(p, t).toLocaleLowerCase()))
  //   .join(', ')
  // const facts = [paths, impactForText(profile.impact_since, t)].filter(Boolean)
  return {
    paths: membership?.paths ?? [],
    facts: impactForText(profile.impact_since, t) ?? '',
    words: profile.impact_details?.trim() || undefined,
  }
}
