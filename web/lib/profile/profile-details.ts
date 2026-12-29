import {
  INVERTED_CANNABIS_CHOICES,
  INVERTED_DIET_CHOICES,
  INVERTED_EDUCATION_CHOICES,
  INVERTED_EXERCISE_CHOICES,
  INVERTED_LANGUAGE_CHOICES,
  INVERTED_MBTI_CHOICES,
  INVERTED_NEUROTYPE_CHOICES,
  INVERTED_ORIENTATION_CHOICES,
  INVERTED_POLITICAL_CHOICES,
  INVERTED_PSYCHEDELICS_CHOICES,
  INVERTED_RELATIONSHIP_STATUS_CHOICES,
  INVERTED_RELIGION_CHOICES,
  INVERTED_ROMANTIC_CHOICES,
  INVERTED_SUBSTANCE_INTENTION_CHOICES,
  SUBSTANCE_PREFERENCE_ABOUT,
} from 'common/choices'
import {MAX_INT, MIN_INT} from 'common/constants'
import {drinksFrequency} from 'common/drinks'
import {
  collapseTransGenders,
  convertGender,
  convertGenderPlural,
  Gender,
  INCLUDING_TRANS_FALLBACK,
} from 'common/gender'
import {getGoogleMapsUrl, getLocationText} from 'common/geodb'
import {MAX_KIDS_CHOICE} from 'common/has-kids'
import {formatDistance, formatHeight, MeasurementSystem} from 'common/measurement-utils'
import {BIG5_ASPECT_LABELS, BIG5_ASPECTS} from 'common/profiles/big5-aspects'
import {Profile} from 'common/profiles/profile'
import {isVeganDiet} from 'common/spaces'
import {WANTS_KIDS_STRENGTH_NAMES} from 'common/wants-kids'
import {sortBy} from 'lodash'
import {getSeekingConnectionText} from 'web/lib/profile/seeking'
import {covidOpenShortLabel, veganForShortText, veganForText} from 'web/lib/spaces/labels'
import {hasVeganSection} from 'web/lib/spaces/profile-sections'
import {convertRace} from 'web/lib/util/convert-types'
import {DOT_SEPARATOR} from 'web/lib/util/dot-separator'
import stringOrStringArrayToText from 'web/lib/util/string-or-string-array-to-text'

/**
 * The words the profile page shows for each Details and Personality row, without the markup.
 *
 * These used to be computed inside the row components in `web/components/profile-about.tsx`. They
 * live here now so that the page and the profile export (`web/lib/profile-export/`) read the same
 * labels from the same code: a field reworded or added here changes both at once. The components
 * only lay the rows out.
 *
 * Every builder returns null when the member has nothing to show for that row, exactly as the
 * component used to return null.
 */

/** `t` as `useT()` returns it. Typed loosely, like the existing helpers in this folder. */
export type Translate = (key: string, fallback: string, params?: Record<string, any>) => string

export type DetailsContext = {
  measurementSystem: MeasurementSystem
  locale: string
  /** Option id → label, from `useChoicesContext()`. Only a fallback for profiles without `*_names`. */
  choices?: {
    work?: Record<string, string>
    interests?: Record<string, string>
    causes?: Record<string, string>
  } | null
}

export type DetailRow = {
  /** Stable id, also the key of the row in the JSON export. */
  key: string
  title: string
  /** The value. Absent when the row only has details (orientation details without a choice). */
  text?: string | null
  /** The quieter line under the value. */
  details?: string | null
  /** A set of short items shown as a run under the value (substance intentions). */
  detailItems?: string[]
  /** Short tags under the value (romantic styles under connection goals). */
  tags?: string[]
  /** A further line under everything else (what they prefer in a partner, for substances). */
  note?: string | null
  /** Where the value links to (the map for where someone was raised). */
  href?: string
}

// Defined in its own module so `web/lib/spaces/labels.ts` can use it too; re-exported for the
// callers that have always imported it from here.
export {DOT_SEPARATOR}

const capitalizeFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

const capitalizeAndRemoveUnderscores = (str: string) => {
  const withSpaces = str.replace(/_/g, ' ')
  return withSpaces.charAt(0).toUpperCase() + withSpaces.slice(1)
}

export function formatChoiceList(
  values: string[] | null | undefined,
  namespace: string,
  invertedChoices: Record<string, string>,
  t: Translate,
): string {
  if (!values?.length) return ''
  return values.map((v) => t(`profile.${namespace}.${v}`, invertedChoices[v] ?? v)).join(', ')
}

/** The order of the "Prefers you ..." line: from using it to not using it. */
const SUBSTANCE_PREFERENCE_DISPLAY_ORDER: string[] = ['use', 'open', 'not']

function formatPartnerPreferences(
  prefs: string[] | null | undefined,
  t: Translate,
): string | undefined {
  if (!prefs?.length) return undefined
  // Stored in the order the boxes were ticked, which differs from one substance to the next. Shown
  // from using it to not using it, so that two rows read the same way.
  const ordered = sortBy(prefs, (p) => {
    const rank = SUBSTANCE_PREFERENCE_DISPLAY_ORDER.indexOf(p)
    return rank === -1 ? SUBSTANCE_PREFERENCE_DISPLAY_ORDER.length : rank
  })
  const items = ordered.map((p) =>
    t(
      `profile.substance_pref_viewer.${p}`,
      SUBSTANCE_PREFERENCE_ABOUT[p as keyof typeof SUBSTANCE_PREFERENCE_ABOUT],
    ),
  )
  // `common.or` is written with a capital in the translations ("Ou", "Oder"): it also stands alone as
  // a divider in the profile form. Inside this sentence it is lowercase.
  const or = t('common.or', 'or').toLowerCase()
  const formatted =
    items.length > 1
      ? `${items.slice(0, -1).join(', ')} ${or} ${items[items.length - 1]}`
      : items[0]
  return `${t('profile.pref_you', 'Prefers you')} ${formatted}`
}

const quoted = (s: string | null | undefined) => (s ? `"${s}"` : undefined)

/**
 * The genders someone is looking for, as plural labels. A gender chosen together with its trans
 * counterpart is one label, "women (cis and trans)", rather than "women, women (trans)"; a gender
 * chosen without it stays "women".
 */
function seekingGenderLabels(prefGender: string[], t: Translate): string[] {
  return collapseTransGenders(prefGender).map(({gender, includingTrans}) => {
    const label = t(`profile.gender.plural.${gender}`, convertGenderPlural(gender as Gender))
    return includingTrans
      ? t('profile.gender.including_trans', INCLUDING_TRANS_FALLBACK, {gender: label})
      : label
  })
}

export function getSeekingText(profile: Profile, t: any, short?: boolean | undefined) {
  const prefGender = profile.pref_gender
  const min = profile.pref_age_min
  const max = profile.pref_age_max
  const seekingGenderText = stringOrStringArrayToText({
    text:
      !prefGender?.length || (prefGender?.includes('male') && prefGender?.includes('female'))
        ? [t('profile.gender.plural.people', 'people')]
        : seekingGenderLabels(prefGender, t).map((label) => label.toLowerCase()),
    preText: t('common.with', 'with'),
    asSentence: true,
    capitalizeFirstLetterOption: false,
    t: t,
  })

  const noMin = (min ?? MIN_INT) <= 18
  const noMax = (max ?? MAX_INT) >= 99

  const ageRangeText =
    noMin && noMax
      ? t('profile.age_any', 'of any age')
      : min == max
        ? t('profile.age_exact', 'exactly {min} years old', {min})
        : noMax
          ? t('profile.age_older_than', 'older than {min}', {min})
          : noMin
            ? t('profile.age_younger_than', 'younger than {max}', {max})
            : t('profile.age_between', 'between {min} - {max} years old', {
                min,
                max,
              })

  return `${getSeekingConnectionText(profile, t, short)} ${seekingGenderText} ${ageRangeText}`
}

/**
 * The same facts as `getSeekingText`, as three middot-separated fragments:
 * `Relationship · men · 30-40`.
 *
 * The sentence form ("Relationship with men between 30 - 40 years old") reads fine in prose but poorly
 * as a value in a labelled column, where the label already supplies the grammar and the connecting
 * words are just length.
 */
export function getCompactSeekingText(
  profile: Profile,
  t: any,
  measurementSystem: MeasurementSystem = 'imperial',
) {
  const {connection, genderText, ageText, distanceText} = getSeekingParts(
    profile,
    t,
    measurementSystem,
  )
  return [connection, genderText, ageText, distanceText].filter(Boolean).join(DOT_SEPARATOR)
}

/**
 * The fragments `getCompactSeekingText` joins, apart: the kind of connection, the genders, the
 * ages and the distance. Each but the first is null when the member set no limit on it. The hero
 * draws them as separate label-and-value pairs rather than one middot-joined run
 * (docs/ui-guidelines.md §3); the Details rail, the cards and the export keep the joined string.
 */
export function getSeekingParts(
  profile: Profile,
  t: any,
  measurementSystem: MeasurementSystem = 'imperial',
) {
  const prefGender = profile.pref_gender
  const min = profile.pref_age_min
  const max = profile.pref_age_max

  const connection = capitalizeFirst(getSeekingConnectionText(profile, t, true))

  // An unconstrained preference is dropped rather than spelled out. "People" and "any age" restate the
  // absence of a filter, which every reader already assumes — printing them spends two of the three
  // slots on nothing. Capitalized when present so each fragment reads as its own fact rather than as
  // one sentence broken by dots.
  const anyGender =
    !prefGender?.length || (prefGender.includes('male') && prefGender.includes('female'))

  const genderText = anyGender
    ? null
    : seekingGenderLabels(prefGender, t).map(capitalizeFirst).join(', ')

  const noMin = (min ?? MIN_INT) <= 18
  const noMax = (max ?? MAX_INT) >= 99

  const ageText =
    noMin && noMax
      ? null
      : min == max
        ? `${min}`
        : noMax
          ? t('profile.age_min_compact', '{min}+', {min})
          : noMin
            ? t('profile.age_max_compact', 'under {max}', {max})
            : t('profile.age_range_compact', '{min}-{max}', {min, max})

  // Only ever present when the member set a ceiling: no limit is the default, and "any distance"
  // would restate the absence of a constraint in a slot meant for facts.
  const distanceText = profile.pref_max_distance
    ? t('profile.max_distance_compact', 'Within {distance}', {
        // Nearest 10, matching the profile form: the member picked "2000 miles" off a list, so
        // showing a reader "3219 km" reports a precision the answer never had.
        distance: formatDistance(profile.pref_max_distance, measurementSystem, 10),
      })
    : null

  return {connection, genderText, ageText, distanceText}
}

/**
 * Connection goals, shared by the Details rail, the hero callout and the export.
 * Returns null when the member has nothing to show for connection goals.
 */
export function getConnectionGoals(
  profile: Profile,
  t: Translate,
  measurementSystem: MeasurementSystem,
) {
  const seekingText = getCompactSeekingText(profile, t, measurementSystem)
  const seekingParts = getSeekingParts(profile, t, measurementSystem)
  const relationship_status = profile.relationship_status ?? []
  const relationshipTypes = profile.pref_relation_styles ?? []

  if (relationship_status.length === 0 && !seekingText) return null

  const relationshipText =
    relationship_status.length > 0
      ? formatChoiceList(
          relationship_status,
          'relationship_status',
          INVERTED_RELATIONSHIP_STATUS_CHOICES,
          t,
        )
      : null

  let romanticStyles: string[] | undefined
  if (relationshipTypes?.includes('relationship')) {
    romanticStyles = profile.pref_romantic_styles
      ?.map((style) => t(`profile.romantic.${style}`, INVERTED_ROMANTIC_CHOICES[style]))
      .filter(Boolean)
  }

  return {seekingText, seekingParts, relationshipText, romanticStyles}
}

export function connectionGoalsRow(
  profile: Profile,
  t: Translate,
  ctx: DetailsContext,
): DetailRow | null {
  const goals = getConnectionGoals(profile, t, ctx.measurementSystem)
  if (!goals) return null
  return {
    key: 'connection_goals',
    title: t('profile.connection_goals', 'Connection Goals'),
    text: goals.seekingText,
    details: goals.relationshipText,
    tags: goals.romanticStyles?.length ? goals.romanticStyles : undefined,
  }
}

export function educationRow(profile: Profile, t: Translate): DetailRow | null {
  const educationLevel = profile.education_level
  const university = profile.university

  let text = ''

  if (educationLevel) {
    text += capitalizeAndRemoveUnderscores(
      t(`profile.education.${educationLevel}`, INVERTED_EDUCATION_CHOICES[educationLevel]),
    )
  }
  if (university) {
    if (educationLevel) text += ` ${t('profile.at', 'at')} `
    text += capitalizeAndRemoveUnderscores(university)
  }
  if (text.length === 0) return null

  return {key: 'education', title: t('profile.education', 'Education'), text}
}

export function workRow(profile: Profile, t: Translate, ctx: DetailsContext): DetailRow | null {
  const occupation_title = profile.occupation_title
  const company = profile.company
  const workAreas = profile.work
    ?.map((id, i) => profile.work_names?.[i] ?? ctx.choices?.['work']?.[id])
    .filter(Boolean)
    .sort((a, b) => a!.localeCompare(b!, ctx.locale)) as string[]

  if (!company && !occupation_title && !workAreas?.length) return null

  const occupationText = `${
    occupation_title ? capitalizeAndRemoveUnderscores(occupation_title) : ''
  }${occupation_title && company ? ` ${t('profile.at', 'at')} ` : ''}${
    company ? capitalizeAndRemoveUnderscores(company) : ''
  }`

  return {
    key: 'work',
    title: t('profile.work', 'Work'),
    text: occupationText,
    details: workAreas?.join(DOT_SEPARATOR),
  }
}

export function childrenRow(profile: Profile, t: Translate): DetailRow | null {
  const hasKidsText =
    typeof profile.has_kids === 'number'
      ? profile.has_kids == 0
        ? t('profile.has_kids.doesnt_have_kids', 'Does not have children')
        : profile.has_kids > 1
          ? t('profile.has_kids_many', 'Has {count} kids', {
              // The form's top option is "4+", stored as 4, so 4 is printed the way it was picked.
              count:
                profile.has_kids === MAX_KIDS_CHOICE ? `${MAX_KIDS_CHOICE}+` : profile.has_kids,
            })
          : t('profile.has_kids_one', 'Has {count} kid', {
              count: profile.has_kids,
            })
      : null

  const wantsKidsStrength = profile.wants_kids_strength
  // Same five answers the profile form offers and the search panel filters on, from one place —
  // three ladders of the same strings drifted apart every time one of them was reworded.
  const wantsKidsText =
    wantsKidsStrength != null && wantsKidsStrength >= 0
      ? t(`profile.wants_kids_${wantsKidsStrength}`, WANTS_KIDS_STRENGTH_NAMES[wantsKidsStrength])
      : null

  if (!hasKidsText && !wantsKidsText) return null

  return {
    key: 'children',
    title: t('profile.children', 'Children'),
    text: hasKidsText,
    details: wantsKidsText,
  }
}

export function politicsRow(profile: Profile, t: Translate): DetailRow | null {
  const politicalBeliefs = profile.political_beliefs
  if (!politicalBeliefs || politicalBeliefs.length === 0) return null
  return {
    key: 'politics',
    title: t('profile.politics', 'Politics'),
    text: formatChoiceList(politicalBeliefs, 'political', INVERTED_POLITICAL_CHOICES, t),
    details: quoted(profile.political_details),
  }
}

export function religionRow(profile: Profile, t: Translate): DetailRow | null {
  const religion = profile.religion
  if (!religion || religion.length === 0) return null
  return {
    key: 'religion',
    title: t('profile.religion', 'Religion'),
    text: formatChoiceList(religion, 'religion', INVERTED_RELIGION_CHOICES, t),
    details: quoted(profile.religious_beliefs),
  }
}

export function dietRow(profile: Profile, t: Translate): DetailRow | null {
  const diet = profile.diet
  if (!diet || diet.length === 0) return null
  const text = formatChoiceList(diet, 'diet', INVERTED_DIET_CHOICES, t)
  // A vegan diet's why, activism, scope and own words have their own section under the bio
  // (`veganSection`, docs/spaces.md §8.1, 2026-12-05); the row keeps the diet and how long. They used
  // to be comma-joined here: "Vegan" / "Vegan for 6 years, For the animals, ..., "own words"".
  if (isVeganDiet(diet)) {
    return {
      key: 'diet',
      title: t('profile.diet', 'Diet'),
      text,
      // "Vegan" / "for 6 years" when vegan is the whole diet; with another value beside it the
      // duration says which one it is about.
      // Only without a vegan section: its heading already says how long ("Why I've been vegan for
      // 6 years"), and the same years twice on one page read as a repeat (2026-12-05).
      details: hasVeganSection(profile)
        ? undefined
        : diet.length === 1
          ? veganForShortText(profile.vegan_since, t)
          : veganForText(profile.vegan_since, t),
    }
  }
  // Not vegan by the space's rule: the vegan columns stay in the row when vegan is unticked, so they
  // are not read here. A note in `diet_details` is still quoted, as for any diet.
  return {
    key: 'diet',
    title: t('profile.diet', 'Diet'),
    text,
    details: quoted(profile.diet_details?.trim()),
  }
}

/**
 * "Disabled" and "Chronically ill", for whichever the member ticked: the words at the top of the
 * profile's "Health and accessibility" card, above the notes, and of the same block in the export
 * (docs/covid-conscious-space.md §3). Empty for a reader the ticks are hidden from: the API sends
 * the columns blank.
 */
export function healthTicks(profile: Profile, t: Translate): string[] {
  return [
    profile.has_disability && t('profile.field.disability', 'Disabled'),
    profile.has_chronic_illness && t('profile.field.chronic_illness', 'Chronically ill'),
  ].filter((word): word is string => !!word)
}

/**
 * The Covid-conscious tick, so it is read on a profile with none of the answers under it. The
 * answers themselves are the covid-conscious section under the bio (`covidSection`), never this row
 * (docs/covid-conscious-space.md §4).
 */
export function covidConsciousRow(profile: Profile, t: Translate): DetailRow | null {
  // The row holds the two COVID ticks, whichever are set: "Covid-conscious", "Open to precautions",
  // or "Covid-conscious · Open to more precautions" for the covid-conscious member who would take
  // more. Each has its own audience and comes blank to a reader it is hidden from, so a reader
  // kept from "Covid-conscious" reads the other one as "Open to precautions".
  const words = [
    profile.covid_conscious && t('profile.field.covid_conscious', 'Covid-conscious'),
    profile.covid_open && covidOpenShortLabel(t, !!profile.covid_conscious),
  ].filter((word): word is string => !!word)
  if (!words.length) return null
  return {
    key: 'covid_conscious',
    title: t('profile.covid', 'COVID'),
    text: words.join(DOT_SEPARATOR),
  }
}

export function exerciseRow(profile: Profile, t: Translate): DetailRow | null {
  const exercise = profile.exercise
  if (!exercise) return null
  return {
    key: 'exercise',
    title: t('profile.exercise', 'Exercise'),
    text: t(`profile.exercise.${exercise}`, INVERTED_EXERCISE_CHOICES[exercise] ?? exercise),
  }
}

export function smokingRow(profile: Profile, t: Translate): DetailRow | null {
  const isSmoker = profile.is_smoker
  if (isSmoker == null) return null
  return {
    key: 'smoking',
    title: t('profile.smoking', 'Smoking'),
    text: isSmoker ? t('profile.smokes', 'Smokes') : t('profile.doesnt_smoke', "Doesn't smoke"),
  }
}

export function alcoholRow(profile: Profile, t: Translate): DetailRow | null {
  // The word the form offers, not the number behind it: "10 drinks per month" was a precision nobody
  // gave. See `common/drinks`.
  const frequency = drinksFrequency(profile.drinks_per_month)
  if (!frequency) return null
  return {
    key: 'alcohol',
    title: t('profile.alcohol', 'Alcohol'),
    text: t(`profile.drinks_frequency.${frequency.key}`, frequency.label),
  }
}

function substanceRow(
  key: 'cannabis' | 'psychedelics',
  title: string,
  value: string | null | undefined,
  labels: Record<string, string>,
  intentions: string[] | null | undefined,
  prefs: string[] | null | undefined,
  t: Translate,
): DetailRow | null {
  if (!value) return null
  const showIntentions = value !== 'never_not_interested' && (intentions?.length ?? 0) > 0
  return {
    key,
    title,
    text: t(`profile.${key}.${value}`, labels[value]),
    detailItems: showIntentions
      ? intentions!.map((i) =>
          t(`profile.substance_intention.${i}`, INVERTED_SUBSTANCE_INTENTION_CHOICES[i]),
        )
      : undefined,
    note: formatPartnerPreferences(prefs, t),
  }
}

export function cannabisRow(profile: Profile, t: Translate): DetailRow | null {
  return substanceRow(
    'cannabis',
    t('profile.cannabis', 'Cannabis'),
    profile.cannabis,
    INVERTED_CANNABIS_CHOICES,
    profile.cannabis_intention,
    profile.cannabis_pref,
    t,
  )
}

export function psychedelicsRow(profile: Profile, t: Translate): DetailRow | null {
  return substanceRow(
    'psychedelics',
    t('profile.psychedelics', 'Psychedelics'),
    profile.psychedelics,
    INVERTED_PSYCHEDELICS_CHOICES,
    profile.psychedelics_intention,
    profile.psychedelics_pref,
    t,
  )
}

export function orientationRow(profile: Profile, t: Translate): DetailRow | null {
  const p = profile as any
  const orientation = p.orientation as string[] | null | undefined
  const orientationDetails = p.orientation_details as string | null | undefined

  if (!orientation?.length && !orientationDetails) return null

  return {
    key: 'orientation',
    title: t('profile.orientation', 'Orientation'),
    text: orientation?.length
      ? formatChoiceList(orientation, 'orientation', INVERTED_ORIENTATION_CHOICES, t)
      : null,
    details: quoted(orientationDetails),
  }
}

export function languagesRow(profile: Profile, t: Translate): DetailRow | null {
  const languages = profile.languages
  if (!languages || languages.length === 0) return null
  return {
    key: 'languages',
    title: t('profile.languages', 'Languages'),
    text: formatChoiceList(languages, 'language', INVERTED_LANGUAGE_CHOICES, t),
  }
}

/** Only when the member wrote something of their own about it: see the order note in `ProfileAbout`. */
export function genderIdentityRow(profile: Profile, t: Translate): DetailRow | null {
  const gender = profile.gender
  const genderDetails = profile.gender_details
  if (!gender || !genderDetails) return null
  return {
    key: 'gender_identity',
    title: t('profile.gender_identity', 'Gender Identity'),
    text: t(`profile.gender.${gender}`, convertGender(gender as Gender)),
    details: quoted(genderDetails),
  }
}

export function ethnicityRow(profile: Profile, t: Translate): DetailRow | null {
  const ethnicity = profile.ethnicity?.filter((r) => r !== 'other')
  if (!ethnicity || ethnicity.length === 0) return null
  return {
    key: 'ethnicity',
    title: t('profile.ethnicity', 'Ethnicity'),
    text: ethnicity.map((r: any) => t(`profile.race.${r}`, convertRace(r))).join(', '),
  }
}

export function raisedInRow(profile: Profile, t: Translate): DetailRow | null {
  const locationText = getLocationText(profile, 'raised_in_')
  if (!locationText) return null
  return {
    key: 'raised_in',
    title: t('profile.raised_in', 'Raised in'),
    text: locationText,
    href: getGoogleMapsUrl(locationText),
  }
}

export function heightRow(profile: Profile, t: Translate, ctx: DetailsContext): DetailRow | null {
  if (profile.height_in_inches == null) return null
  return {
    key: 'height',
    title: t('profile.optional.height', 'Height'),
    text: formatHeight(profile.height_in_inches, ctx.measurementSystem),
  }
}

export function neurotypeRow(profile: Profile, t: Translate): DetailRow | null {
  const p = profile as any
  const neurotype = p.neurotype as string[] | null | undefined
  const neurotypeDetails = p.neurotype_details as string | null | undefined

  if (!neurotype?.length && !neurotypeDetails) return null

  return {
    key: 'neurotype',
    title: t('profile.neurotype', 'Neurotype'),
    text: neurotype?.length
      ? formatChoiceList(neurotype, 'neurotype', INVERTED_NEUROTYPE_CHOICES, t)
      : null,
    details: quoted(neurotypeDetails),
  }
}

export function mbtiRow(profile: Profile, t: Translate): DetailRow | null {
  if (!profile.mbti) return null
  return {key: 'mbti', title: t('profile.mbti', 'MBTI'), text: INVERTED_MBTI_CHOICES[profile.mbti]}
}

export const BIG5_KEYS = [
  'big5_openness',
  'big5_conscientiousness',
  'big5_extraversion',
  'big5_agreeableness',
  'big5_neuroticism',
] as const

export type Big5Key = (typeof BIG5_KEYS)[number]

export function big5Traits(profile: Profile, t: Translate) {
  const labels: Record<Big5Key, string> = {
    big5_openness: t('profile.big5_openness', 'Openness'),
    big5_conscientiousness: t('profile.big5_conscientiousness', 'Conscientiousness'),
    big5_extraversion: t('profile.big5_extraversion', 'Extraversion'),
    big5_agreeableness: t('profile.big5_agreeableness', 'Agreeableness'),
    big5_neuroticism: t('profile.big5_neuroticism', 'Neuroticism'),
  }
  return BIG5_KEYS.map((key) => ({key, label: labels[key], value: profile[key]}))
}

/** The Big Five as one text row, for the export. The page draws them as five small bars instead. */
export function big5Row(profile: Profile, t: Translate): DetailRow | null {
  const traits = big5Traits(profile, t).filter((trait) => trait.value != null)
  if (!traits.length) return null
  return {
    key: 'big5',
    title: t('profile.big5', 'Big Five'),
    text: traits.map((trait) => `${trait.label} ${trait.value}`).join(', '),
  }
}

/**
 * The aspects to show, in the order of the traits (`common/src/profiles/big5-aspects.ts`), so every
 * entry sits by the other aspect of its trait. An aspect is listed only under a trait that has a
 * score: it is a detail of that score, and the database does not hold a row to that, so one written
 * past the form may carry an aspect with no trait above it.
 */
export function big5Aspects(profile: Profile, t: Translate) {
  return BIG5_KEYS.flatMap((trait) =>
    profile[trait] == null
      ? []
      : BIG5_ASPECTS[trait].flatMap((key) => {
          const value = profile[key]
          return value == null ? [] : [{key, label: t(`profile.${key}`, BIG5_ASPECT_LABELS[key]), value}]
        }),
  )
}

/** The aspects a member filled in as one text row, for the export. The page draws them as a small list. */
export function big5AspectsRow(profile: Profile, t: Translate): DetailRow | null {
  const aspects = big5Aspects(profile, t)
  if (!aspects.length) return null
  return {
    key: 'big5_aspects',
    title: t('profile.big5_aspects', 'Big Five aspects'),
    text: aspects.map((aspect) => `${aspect.label} ${aspect.value}`).join(', '),
  }
}

/** The Details rows in the order the page shows them. See the order note in `ProfileAbout`. */
export function getDetailRows(profile: Profile, t: Translate, ctx: DetailsContext): DetailRow[] {
  return [
    connectionGoalsRow(profile, t, ctx),
    workRow(profile, t, ctx),
    educationRow(profile, t),
    childrenRow(profile, t),
    politicsRow(profile, t),
    religionRow(profile, t),
    dietRow(profile, t),
    // No Impact row (2026-12-05): its paths, years and giving are labelled lines of the Impact section
    // under the bio (`impactSection` in `web/lib/spaces/profile-sections.ts`).
    exerciseRow(profile, t),
    covidConsciousRow(profile, t),
    smokingRow(profile, t),
    alcoholRow(profile, t),
    cannabisRow(profile, t),
    psychedelicsRow(profile, t),
    orientationRow(profile, t),
    languagesRow(profile, t),
    genderIdentityRow(profile, t),
    ethnicityRow(profile, t),
    raisedInRow(profile, t),
    heightRow(profile, t, ctx),
  ].filter((row): row is DetailRow => row != null)
}

/** The Personality rows in the order the page shows them. */
export function getPersonalityRows(profile: Profile, t: Translate): DetailRow[] {
  return [
    neurotypeRow(profile, t),
    mbtiRow(profile, t),
    big5Row(profile, t),
    big5AspectsRow(profile, t),
  ].filter((row): row is DetailRow => row != null)
}
