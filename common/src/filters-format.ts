import {
  INVERTED_CANNABIS_CHOICES,
  INVERTED_DIET_CHOICES,
  INVERTED_EDUCATION_CHOICES,
  INVERTED_EXERCISE_CHOICES,
  INVERTED_GENDERS,
  INVERTED_LANGUAGE_CHOICES,
  INVERTED_MBTI_CHOICES,
  INVERTED_NEUROTYPE_CHOICES,
  INVERTED_ORIENTATION_CHOICES,
  INVERTED_POLITICAL_CHOICES,
  INVERTED_PSYCHEDELICS_CHOICES,
  INVERTED_RELATIONSHIP_CHOICES,
  INVERTED_RELATIONSHIP_STATUS_CHOICES,
  INVERTED_RELIGION_CHOICES,
  INVERTED_ROMANTIC_CHOICES,
  INVERTED_SUBSTANCE_INTENTION_CHOICES,
  LAST_ONLINE_CHOICES,
} from 'common/choices'
import {FilterFields, initialFilters, pickKnownFilters} from 'common/filters'
import {collapseTransGenders, INCLUDING_TRANS_FALLBACK} from 'common/gender'
import {hasKidsNames} from 'common/has-kids'
import {milesToKm} from 'common/measurement-utils'
import {isSpaceSlug, SPACES} from 'common/spaces'
import {
  WANTS_KIDS_MAX_STRENGTH,
  WANTS_KIDS_MIN_STRENGTH,
  WANTS_KIDS_STRENGTH_SHORT_NAMES,
} from 'common/wants-kids'
import {capitalize} from 'lodash'

const filterLabels: Record<string, string> = {
  geodbCityIds: '',
  location: '',
  // No label: "France" says it is a country, as "English" says it is a language.
  country: '',
  name: 'Searching',
  genders: '',
  pref_gender: 'Gender they seek',
  // No label on these four (education, diet, political views, MBTI): "Masters", "Vegetarian",
  // "Progressive" and "INTJ" each say what they are. Exercise, last active and compatibility keep
  // theirs, because "2–4 times a week" or "At least 70%" alone could be about anything.
  education_levels: '',
  pref_age_max: 'Max age',
  pref_age_min: 'Min age',
  relationship_status: '',
  has_kids: '',
  wants_kids_range: 'Desire for kids',
  twoWay: '',
  // "Vegan space" and "Verified only" each say what they are.
  space: '',
  verified_only: '',
  include_covid_open: '',
  is_smoker: '',
  // "Disabled", "Not chronically ill", "Covid-conscious": each says what it is.
  has_disability: '',
  has_chronic_illness: '',
  covid_conscious: '',
  exercise: 'Exercise',
  pref_relation_styles: '',
  pref_romantic_styles: '',
  interests: '',
  causes: '',
  work: '',
  religion: '',
  orientation: '',
  neurotype: '',
  orderBy: '',
  hasPhoto: '',
  hasVerifiedPhoto: '',
  // See `DIET_LABEL_FOR_OTHER` below for the one diet value that still gets the label.
  diet: '',
  political_beliefs: '',
  languages: '',
  mbti: '',
  last_active: 'Active',
  compatibility_min: 'Compatibility',
  // Lower case, as the filter keys are. They were written `Psychedelics_intention` and
  // `Cannabis_intention`, which matched no filter, so the pill fell back to the raw key and read
  // "Cannabis_intention: Recreational".
  psychedelics_intention: 'Psychedelics (intentions)',
  cannabis_intention: 'Cannabis (intentions)',
}

/** The diet filter's label, used only when the value would not make sense without it. */
const DIET_LABEL_FOR_OTHER = 'Diet'

export type locationType = {
  location: {
    name: string
  }
  radius: number
}

export const SKIPPED_FORMAT_FILTERS_KEYS = [
  'pref_age_min',
  'pref_age_max',
  'geodbCityIds',
  'orderBy',
  'shortBio',
  'targetArea',
  'lat',
  'lon',
  'radius',
  'raised_in_lat',
  'raised_in_lon',
  'raised_in_radius',
  // Big Five min/max keys are handled separately
  'big5_openness_min',
  'big5_openness_max',
  'big5_conscientiousness_min',
  'big5_conscientiousness_max',
  'big5_extraversion_min',
  'big5_extraversion_max',
  'big5_agreeableness_min',
  'big5_agreeableness_max',
  'big5_neuroticism_min',
  'big5_neuroticism_max',
  // Drinks min/max keys are handled separately
  'drinks_min',
  'drinks_max',
  // Kid-desire band keys are handled separately
  'wants_kids_range_min',
  'wants_kids_range_max',
]

export function formatFilters(
  filters: Partial<FilterFields>,
  location: locationType | null,
  choicesIdsToLabels: Record<string, any>,
  measurementSystem?: 'metric' | 'imperial',
  t?: (key: string, fallback: string) => string,
  /**
   * `inWords` is for a place where the list is read cold, away from the filter panel: the alert
   * email. There a filter's name on its own does not say what it does ("Two-way search"), and a bare
   * value does not say what it is a value of ("English"), so the entry is spelled out: "Looking for
   * someone like you", "Speaking English". The chips in the app keep the short forms, which sit
   * beside the controls that explain them.
   *
   * The language is "Speaking English" everywhere since 2026-11-28 (Martin), the chips included: a
   * bare "English" among "Grenoble" and "Age: 25-45" does not say what it is a value of there
   * either. `inWords` now only changes the two-way entry.
   */
  opts: {inWords?: boolean} = {},
): string[] | null {
  const {inWords} = opts
  const entries: string[] = []

  // Helper function to translate UI text
  const translate = (key: string, fallback: string): string => {
    return t ? t(key, fallback) : fallback
  }

  let ageEntry = null
  let ageMin: number | undefined | null = filters.pref_age_min
  if (ageMin == 18) ageMin = undefined
  let ageMax = filters.pref_age_max
  if (ageMax == 100) ageMax = undefined
  if (ageMin || ageMax) {
    let text: string = translate('filter.age.label', 'Age') + ': '
    if (ageMin) text = `${text}${ageMin}`
    if (ageMax) {
      if (ageMin) {
        text = `${text}-${ageMax}`
      } else {
        text = `${text}${translate('filter.age.up_to', 'up to')} ${ageMax} ${translate('filter.age.years', 'years old')}`
      }
    } else {
      text = `${text}+`
    }
    ageEntry = text
  }

  // Only filters the app still has. A saved search outlives the code that wrote it, and a retired
  // key has no label and no value names, so it used to fall through and print raw
  // ("Wants_kids_strength: 2"). The search itself ignores such keys (`get-profiles`), so naming one
  // here would also describe a filter that is not being applied.
  Object.entries(pickKnownFilters(filters)).forEach(([key, value]) => {
    const typedKey = key as keyof FilterFields

    if (value === undefined || value === null) return
    if (SKIPPED_FORMAT_FILTERS_KEYS.includes(typedKey)) return
    if (Array.isArray(value) && value.length === 0) return
    if (initialFilters[typedKey] === value) return
    // A boolean filter that is off is not a filter; only `true` is worth a chip.
    if (typedKey === 'twoWay' && !value) return
    if (typedKey === 'verified_only' && !value) return
    if (typedKey === 'include_covid_open' && !value) return

    // "Other" alone names no diet, so that one selection keeps the label: "Diet: Other".
    const isOnlyOtherDiet =
      typedKey === 'diet' && Array.isArray(value) && value.length === 1 && value[0] === 'other'
    const label = isOnlyOtherDiet ? DIET_LABEL_FOR_OTHER : (filterLabels[typedKey] ?? key)

    // Translate the label if it exists and we have a translation function
    let translatedLabel = label
    if (label && t) {
      const labelKey = `filter.label.${typedKey}`
      translatedLabel = t(labelKey, capitalize(label))
    }

    // console.log(key, value)
    let stringValue = value
    if (key === 'has_kids')
      stringValue = translate(`profile.has_kids.${value}`, hasKidsNames[value as number])
    else if (key === 'is_smoker')
      stringValue = translate(
        `profile.smoker.${value ? 'yes' : 'no'}`,
        value ? 'Smoker' : 'Non-smoker',
      )
    else if (key === 'has_disability')
      stringValue = translate(
        `filter.has_disability.${value ? 'yes' : 'no'}`,
        value ? 'Disabled' : 'Not disabled',
      )
    else if (key === 'has_chronic_illness')
      stringValue = translate(
        `filter.has_chronic_illness.${value ? 'yes' : 'no'}`,
        value ? 'Chronically ill' : 'Not chronically ill',
      )
    else if (key === 'covid_conscious')
      stringValue = translate(
        `filter.covid_conscious.${value ? 'yes' : 'no'}`,
        value ? 'Covid-conscious' : 'Not covid-conscious',
      )
    else if (key === 'last_active')
      stringValue = translate(
        `filter.last_active.${value}`,
        LAST_ONLINE_CHOICES[value as keyof typeof LAST_ONLINE_CHOICES] ?? value,
      )
    else if (key === 'hasPhoto')
      stringValue = value && translate('filter.has_photo.title', 'Has photos')
    else if (key === 'hasVerifiedPhoto')
      stringValue = value && translate('filter.has_verified_photo', 'Main photo verified')
    else if (key === 'twoWay')
      stringValue = inWords
        ? translate('filter.two_way.in_words', 'Looking for someone like you')
        : translate('filter.two_way.title', 'Two-way search')
    else if (key === 'verified_only')
      stringValue = translate('spaces.directory.verified_only', 'Verified only')
    else if (key === 'include_covid_open')
      stringValue = translate(
        'spaces.directory.include_covid_open.chip',
        'With people open to precautions',
      )
    else if (key === 'space')
      stringValue = translate(
        `spaces.${value}.name`,
        isSpaceSlug(value) ? SPACES[value].name : String(value),
      )
    else if (key === 'compatibility_min')
      stringValue = translate('filter.compatibility.at_least', 'At least {value}%').replace(
        '{value}',
        String(value),
      )

    if (Array.isArray(value)) {
      if (choicesIdsToLabels[key]) {
        value = value.map((id) => choicesIdsToLabels[key][id])
      } else if (key === 'mbti') {
        value = value.map((s) => INVERTED_MBTI_CHOICES[s])
      } else if (key === 'pref_romantic_styles') {
        value = value.map((s) => translate(`profile.romantic.${s}`, INVERTED_ROMANTIC_CHOICES[s]))
      } else if (key === 'pref_relation_styles') {
        value = value.map((s) =>
          translate(`profile.relationship.${s}`, INVERTED_RELATIONSHIP_CHOICES[s]),
        )
      } else if (key === 'relationship_status') {
        value = value.map((s) =>
          translate(`profile.relationship_status.${s}`, INVERTED_RELATIONSHIP_STATUS_CHOICES[s]),
        )
      } else if (key === 'political_beliefs') {
        value = value.map((s) => translate(`profile.political.${s}`, INVERTED_POLITICAL_CHOICES[s]))
      } else if (key === 'diet') {
        value = value.map((s) => translate(`profile.diet.${s}`, INVERTED_DIET_CHOICES[s]))
      } else if (key === 'education_levels') {
        value = value.map((s) => translate(`profile.education.${s}`, INVERTED_EDUCATION_CHOICES[s]))
      } else if (key === 'religion') {
        value = value.map((s) => translate(`profile.religion.${s}`, INVERTED_RELIGION_CHOICES[s]))
      } else if (key === 'orientation') {
        value = value.map((s) =>
          translate(`profile.orientation.${s}`, INVERTED_ORIENTATION_CHOICES[s] ?? s),
        )
      } else if (key === 'neurotype') {
        value = value.map((s) =>
          translate(`profile.neurotype.${s}`, INVERTED_NEUROTYPE_CHOICES[s] ?? s),
        )
      } else if (key === 'languages') {
        value = value.map((s) => translate(`profile.language.${s}`, INVERTED_LANGUAGE_CHOICES[s]))
      } else if (key === 'pref_gender' || key === 'genders') {
        // "Woman" picked together with "Woman (trans)" reads as one entry, "Woman (cis and trans)".
        value = collapseTransGenders(value).map(({gender, includingTrans}) => {
          const label = translate(`profile.gender.${gender}`, INVERTED_GENDERS[gender] ?? gender)
          return includingTrans
            ? translate('profile.gender.including_trans', INCLUDING_TRANS_FALLBACK).replace(
                '{gender}',
                label,
              )
            : label
        })
      } else if (key === 'exercise') {
        value = value.map((s) =>
          translate(`profile.exercise.${s}`, INVERTED_EXERCISE_CHOICES[s] ?? s),
        )
      } else if (key === 'cannabis') {
        value = value.map((s) => translate(`profile.cannabis.${s}`, INVERTED_CANNABIS_CHOICES[s]))
      } else if (key === 'psychedelics') {
        value = value.map((s) =>
          translate(`profile.psychedelics.${s}`, INVERTED_PSYCHEDELICS_CHOICES[s]),
        )
      } else if (['cannabis_intention', 'psychedelics_intention'].includes(key)) {
        value = value.map((s) =>
          translate(`profile.substance_intention.${s}`, INVERTED_SUBSTANCE_INTENTION_CHOICES[s]),
        )
      }
      stringValue = value.join(', ')
      // "Speaking English", with no colon: a sentence fragment, not a label and its value.
      if (key === 'languages')
        stringValue = translate('filter.languages.speaking', 'Speaking {languages}').replace(
          '{languages}',
          String(stringValue),
        )
    }

    if (!label) {
      const str = String(stringValue)
      stringValue = str.charAt(0).toUpperCase() + str.slice(1)
    }

    const display = stringValue

    entries.push(`${translatedLabel}${translatedLabel ? ': ' : ''}${display}`)
  })

  if (ageEntry) entries.push(ageEntry)

  // Process Big Five personality traits as ranges
  const big5Traits = [
    {name: 'openness', min: 'big5_openness_min', max: 'big5_openness_max'},
    {
      name: 'conscientiousness',
      min: 'big5_conscientiousness_min',
      max: 'big5_conscientiousness_max',
    },
    {
      name: 'extraversion',
      min: 'big5_extraversion_min',
      max: 'big5_extraversion_max',
    },
    {
      name: 'agreeableness',
      min: 'big5_agreeableness_min',
      max: 'big5_agreeableness_max',
    },
    {
      name: 'neuroticism',
      min: 'big5_neuroticism_min',
      max: 'big5_neuroticism_max',
    },
  ] as const

  big5Traits.forEach(({name, min, max}) => {
    const minValue = filters[min as keyof FilterFields] as number | undefined
    const maxValue = filters[max as keyof FilterFields] as number | undefined

    if (minValue !== undefined || maxValue !== undefined) {
      const traitName = translate(`profile.big5_${name}`, capitalize(name))
      let rangeText: string

      if (minValue !== undefined && maxValue !== undefined) {
        // Both min and max: "12-78"
        rangeText = `${minValue}-${maxValue}`
      } else if (minValue !== undefined) {
        // Only min: "12+"
        rangeText = `${minValue}+`
      } else {
        // Only max: "up to 82"
        rangeText = `${translate('filter.age.up_to', 'up to')} ${maxValue}`
      }

      entries.push(`${traitName}: ${rangeText}`)
    }
  })

  // Process drinks as range
  const drinksMin = filters.drinks_min
  const drinksMax = filters.drinks_max
  if (drinksMin !== undefined || drinksMax !== undefined) {
    const drinksLabel = translate('filter.label.drinks', 'Drinks')
    const perMonth = translate('filter.drinks.per_month', 'per month')
    let drinksText: string

    if (drinksMin !== undefined && drinksMax !== undefined) {
      // Both min and max: "12-78"
      drinksText = drinksMin === drinksMax ? String(drinksMax) : `${drinksMin}-${drinksMax}`
    } else if (drinksMin !== undefined) {
      // Only min: "12+"
      drinksText = `${drinksMin}+`
    } else {
      // Only max: "up to 82"
      drinksText = drinksMax === 0 ? '0' : `${translate('filter.age.up_to', 'up to')} ${drinksMax}`
    }

    // A ceiling of zero is not a quantity: "Drinks: 0 per month" says "Doesn't drink" the long way.
    // The same sentence the profile uses for that answer, and no label, since it needs none.
    if (drinksMax === 0 && !drinksMin) {
      entries.push(translate('profile.drinks_frequency_sentence.never', "Doesn't drink"))
    } else {
      entries.push(`${drinksLabel}: ${drinksText} ${perMonth}`)
    }
  }

  // Kid-desire band, spelled out with the answers themselves rather than the raw 0-4 strengths,
  // which mean nothing outside the database.
  const kidsMin = filters.wants_kids_range_min
  const kidsMax = filters.wants_kids_range_max
  if (kidsMin != null || kidsMax != null) {
    // "Kids: no to neutral". It read "Desire for kids: Does not want children - Neutral", which a
    // filter pill cut off before the end of the range, the half that says what is being searched.
    // So: the short label (as "Age:" beside it), the short answer names the slider's tick marks
    // use, in lower case after the colon, and "to" rather than a hyphen between them.
    const kidsLabel = translate('filter.pill.wants_kids', 'Kids')
    const answer = (v: number) =>
      translate(
        `filter.wants_kids.short.${v}`,
        WANTS_KIDS_STRENGTH_SHORT_NAMES[v] ?? String(v),
      ).toLowerCase()
    // An open end is spelled out as the answer it stops at rather than left implicit: "wants kids"
    // and "leans toward wanting kids or more" are the same set, and the first one reads.
    const lo = kidsMin ?? WANTS_KIDS_MIN_STRENGTH
    const hi = kidsMax ?? WANTS_KIDS_MAX_STRENGTH
    const kidsText =
      lo === hi ? answer(lo) : `${answer(lo)} ${translate('filter.range.to', 'to')} ${answer(hi)}`

    entries.push(`${kidsLabel}: ${kidsText}`)
  }

  if (location?.location?.name) {
    const radius = location?.radius || 0
    // Nearest 10, matching every other place a picked distance is shown: the radius is chosen off a
    // fixed ladder, so the miles→km conversion's last two digits are noise, not precision.
    const round = (value: number) => Math.round(value / 10) * 10
    let formattedRadius: string
    if (measurementSystem === 'metric') {
      formattedRadius = `${round(milesToKm(radius))} km`
    } else {
      formattedRadius = `${round(radius)}mi`
    }
    const locString = `${location?.location?.name} (${formattedRadius})`
    entries.push(locString)
  }

  if (entries.length === 0) return [translate('filter.any_new_users', 'Any new user')]

  return entries
}
