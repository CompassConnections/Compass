import {Profile} from 'common/profiles/profile'
import {isVeganDiet, yearsSince} from 'common/spaces'
import {
  covidPrecautionShortLabels,
  impactForText,
  impactGivingLineLabel,
  pathLabel,
  veganActivismLabel,
  veganForText,
  veganReasonsSentence,
  veganScopeShortLabel,
} from 'web/lib/spaces/labels'

/**
 * The sections the space fields get on a profile, under the bio (docs/spaces.md §8.1): why someone is
 * vegan, why they live for others. Pure functions of the profile and a translator, so the profile page
 * (`web/components/profile/space-sections.tsx`) and the profile export (`web/lib/profile-export/`)
 * read the same headings and the same words.
 *
 * Until 2026-12-05 the vegan fields were comma-joined into the grey line under the Diet row of the
 * Details rail: five answers without their questions, the member's own words last and in the
 * smallest text. The Impact fields were not on the page at all, only in the export's details. The rail keeps the diet and how long (`dietRow` in
 * `web/lib/profile/profile-details.ts`); the Impact facts are lines of their section.
 */

type T = (key: string, fallback: string, params?: Record<string, any>) => string

export type SpaceSectionKey = 'vegan' | 'impact' | 'covid-conscious'

/** A quiet labelled line under the words: "Applies to: Food · Clothing". Only ticked items. */
export type SpaceSectionFact = {
  key:
    | 'scope'
    | 'activism'
    | 'paths'
    | 'since'
    | 'giving'
    | 'precautions'
    | 'precautions_other'
    | 'partner_needs'
  label: string
  items: string[]
  /**
   * The one item is the member's own sentences ("What I need in a partner or friends"), not a ticked
   * answer: the page sets it as prose under its label, where a ticked answer sits beside it.
   */
  prose?: boolean
}

export type SpaceSection = {
  key: SpaceSectionKey
  /** First person, with the duration where there is one: "Why I've been vegan for 6 years". */
  heading: string
  /**
   * The reasons as one sentence, "For the animals, the environment, and my health"
   * (`veganReasonsSentence`). Absent for Impact, and with no reason ticked.
   */
  reasons?: string
  /** The member's own words, plain text, trimmed, line breaks kept. Never HTML. */
  words?: string
  facts: SpaceSectionFact[]
}

const ownWords = (text: string | null | undefined) => text?.trim() || undefined

/**
 * The vegan section's heading. A whole sentence per case, never assembled, so each language can
 * word it its own way. When the section has a why (reasons or own words) it asks the question the
 * section answers; when it only has activism or scope, it states the duration ("Vegan for 6 years").
 */
export function veganSectionHeading(since: number | null | undefined, hasWhy: boolean, t: T) {
  const years = yearsSince(since)
  if (!hasWhy)
    return veganForText(since, t) ?? t('profile.vegan_section.being_vegan', 'Being vegan')
  if (years === undefined) return t('profile.vegan_section.why', "Why I'm vegan")
  if (years === 0) return t('profile.vegan_section.why_this_year', 'Why I went vegan this year')
  if (years === 1) return t('profile.vegan_section.why_one_year', "Why I've been vegan for a year")
  return t('profile.vegan_section.why_years', "Why I've been vegan for {n} years", {n: years})
}

/**
 * Whether the profile gets a vegan section: the rule `veganSection` applies, without building the
 * words. The Diet row asks it too (`dietRow`), to leave the years to the section's heading.
 */
export const hasVeganSection = (profile: Profile) =>
  isVeganDiet(profile.diet) &&
  (!!profile.vegan_reasons?.length ||
    !!ownWords(profile.diet_details) ||
    !!profile.vegan_scope?.length ||
    !!profile.vegan_activism)

/**
 * Shown when the diet passes the Vegan space's rule and at least one of reasons, own words, activism
 * or scope is filled. The vegan columns are kept when a member unticks vegan (the save does not clear
 * them), so the diet is checked here: a member who is no longer vegan does not show stale answers.
 * The year alone makes no section; it goes on the Diet row.
 */
export function veganSection(profile: Profile, t: T, locale: string): SpaceSection | null {
  if (!hasVeganSection(profile)) return null
  const reasons = veganReasonsSentence(profile.vegan_reasons, t, locale)
  const words = ownWords(profile.diet_details)
  const scope = (profile.vegan_scope ?? []).map((s) => veganScopeShortLabel(s, t))
  const activism = profile.vegan_activism ? veganActivismLabel(profile.vegan_activism, t) : null
  if (!reasons && !words && !scope.length && !activism) return null

  const facts: SpaceSectionFact[] = []
  if (scope.length) {
    facts.push({
      key: 'scope',
      label: t('profile.vegan_section.applies_to', 'Applies to'),
      items: scope,
    })
  }
  if (activism) {
    facts.push({
      key: 'activism',
      label: t('profile.vegan_section.activism', 'Activism'),
      items: [activism],
    })
  }

  return {
    key: 'vegan',
    heading: veganSectionHeading(profile.vegan_since, !!reasons || !!words, t),
    reasons,
    words,
    facts,
  }
}

/**
 * The Impact section's heading, one whole sentence per case: "Why I take doing good seriously, and
 * how" with the member's words and at least one fact line, "Why I take doing good seriously" with the
 * words alone, "How I do good" with the facts alone.
 */
export function impactSectionHeading(hasWords: boolean, hasFacts: boolean, t: T) {
  if (hasWords && hasFacts) {
    return t('profile.impact_section.heading_why_how', 'Why I take doing good seriously, and how')
  }
  if (hasWords) return t('profile.impact_section.heading', 'Why I take doing good seriously')
  return t('profile.impact_section.heading_how', 'How I do good')
}

/**
 * Shown when any of the member's words, paths, years or giving is there (2026-12-05): the words as
 * prose, then "Through" (the paths), "How long" and "Giving" as quiet labelled lines, like the vegan
 * section's. There is no Impact row in the Details rail.
 *
 * The years, giving and words are the `impact` field's columns and come blank when it is hidden from
 * the reader; the paths come with the membership on the profile, as the API sent it.
 */
export function impactSection(profile: Profile, t: T): SpaceSection | null {
  const words = ownWords(profile.impact_details)
  const paths = (profile.spaces?.find((s) => s.space === 'impact')?.paths ?? []).map((p) =>
    pathLabel(p, t),
  )
  const since = impactForText(profile.impact_since, t)
  const giving = profile.impact_giving ? impactGivingLineLabel(profile.impact_giving, t) : null

  const facts: SpaceSectionFact[] = []
  if (paths.length) {
    facts.push({key: 'paths', label: t('profile.impact_section.through', 'Through'), items: paths})
  }
  if (since) {
    facts.push({
      key: 'since',
      label: t('profile.impact_section.how_long', 'How long'),
      items: [since],
    })
  }
  if (giving) {
    facts.push({
      key: 'giving',
      label: t('profile.impact_section.giving', 'Giving'),
      items: [giving],
    })
  }
  if (!words && !facts.length) return null

  return {
    key: 'impact',
    heading: impactSectionHeading(!!words, facts.length > 0, t),
    words,
    facts,
  }
}

/**
 * Whether the profile gets a covid-conscious section: the tick is set and at least one of the
 * answers under it is filled. The answers are kept when the tick is removed (the save does not clear
 * them), so the tick is checked here, as the diet is for the vegan section.
 */
export const hasCovidSection = (profile: Profile) =>
  !!profile.covid_conscious &&
  (!!profile.covid_precautions?.length ||
    !!ownWords(profile.covid_precautions_other) ||
    !!ownWords(profile.covid_details) ||
    !!ownWords(profile.covid_partner_needs))

/**
 * Every covid-conscious answer, in a section of its own under the bio like the two above
 * (docs/covid-conscious-space.md §4), for a member in the space or not: why, in the member's words,
 * then the ticked precautions as one quiet line, the precautions they wrote themselves under it,
 * then what they need in a partner, in their words.
 *
 * The four columns share the audience of the tick and come blank to a reader it is hidden from, the
 * tick with them, so nothing is drawn.
 */
export function covidSection(profile: Profile, t: T): SpaceSection | null {
  if (!hasCovidSection(profile)) return null
  const words = ownWords(profile.covid_details)
  const precautions = covidPrecautionShortLabels(profile.covid_precautions, t)
  const otherPrecautions = ownWords(profile.covid_precautions_other)
  const needs = ownWords(profile.covid_partner_needs)
  if (!words && !precautions.length && !otherPrecautions && !needs) return null

  const facts: SpaceSectionFact[] = []
  if (precautions.length) {
    facts.push({
      key: 'precautions',
      label: t('profile.covid_section.precautions', 'Precautions'),
      items: precautions,
    })
  }
  if (otherPrecautions) {
    // Under the ticked ones it is "Other precautions", as in the form. Alone it is the member's
    // whole answer, so it takes the plain label: "other" than nothing reads wrong.
    facts.push({
      key: 'precautions_other',
      label: precautions.length
        ? t('profile.covid_section.precautions_other', 'Other precautions')
        : t('profile.covid_section.precautions', 'Precautions'),
      items: [otherPrecautions],
      prose: true,
    })
  }
  if (needs) {
    facts.push({
      key: 'partner_needs',
      label: t('profile.covid_section.partner_needs', 'What I need in a partner or friends'),
      items: [needs],
      prose: true,
    })
  }

  return {
    key: 'covid-conscious',
    heading: words
      ? t('profile.covid_section.why', "Why I'm covid-conscious")
      : t('profile.covid_section.being', 'Being covid-conscious'),
    words,
    facts,
  }
}

/** The sections, in the page's order. `locale` is the reader's, for the list of reasons. */
export function spaceSections(profile: Profile, t: T, locale: string): SpaceSection[] {
  return [
    veganSection(profile, t, locale),
    impactSection(profile, t),
    covidSection(profile, t),
  ].filter((section): section is SpaceSection => section != null)
}
