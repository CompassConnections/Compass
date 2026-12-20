import {OptionTableKey} from 'common/profiles/constants'
import {Profile, ProfileRow} from 'common/profiles/profile'
import {type SpaceSlug} from 'common/spaces'
import {filterDefined} from 'common/util/array'
import {cloneDeep, pick} from 'lodash'

export type FilterFields = {
  orderBy: 'last_online_time' | 'created_time' | 'compatibility_score'
  last_active: string | null | undefined
  geodbCityIds: string[] | null | undefined
  lat: number | null | undefined
  lon: number | null | undefined
  radius: number | null | undefined
  // Exact match on `profiles.country` (the normalized spelling, see `normalizeCountry`). An alternative
  // to the city + radius pair above — the UI sets one or the other — for searches like "anywhere in
  // the US" that no radius can express.
  country: string | null | undefined
  raised_in_lat: number | null | undefined
  raised_in_lon: number | null | undefined
  raised_in_radius: number | null | undefined
  genders: string[] | null | undefined
  // The band of "I would like to have kids" answers (the 0-4 agreement scale) this search accepts.
  // A band rather than a single value: the question it answers is "close enough to mine?", which has
  // two ends — see `getWantsKidsRange`.
  wants_kids_range_min: number | null | undefined
  wants_kids_range_max: number | null | undefined
  // Two-way search: on top of everything else here, require that the searcher *also* passes what
  // each candidate said they were looking for. Every other field in this type points one way.
  twoWay: boolean | null | undefined
  // Only profiles whose stored compatibility with the searcher is at least this many percent
  // (0-100). Scored on `compatibility_scores.score`, the number the card shows, against the member
  // running the search; pairs with no row (a dealbreaker between them) never pass. Exists mostly so
  // a saved search, and the email alert built on it, can ask for more than the dealbreakers alone.
  compatibility_min: number | null | undefined
  // A space's directory (docs/spaces.md §8). `space` is not a filter a member sets: the directory
  // they are in adds it to the request, and to a search saved there, so that its alerts stay inside
  // the space. `verified_only` is a real filter, offered in a space that verifies its members.
  // `include_covid_open` is the one filter that widens: inside the Covid-conscious space it adds
  // the people outside it who ticked "Open to COVID precautions" (docs/covid-conscious-space.md §5.1).
  space: SpaceSlug | null | undefined
  verified_only: boolean | null | undefined
  include_covid_open: boolean | null | undefined
  cannabis: string[] | null | undefined
  psychedelics: string[] | null | undefined
  // Scalar on the profile, multi-select as a filter — same shape as `cannabis` above.
  exercise: string[] | null | undefined
  education_levels: string[] | null | undefined
  mbti: string[] | null | undefined
  name: string | null | undefined
  shortBio: boolean | null | undefined
  hasPhoto: boolean | null | undefined
  // Only profiles whose main photo was matched with a live selfie (docs/photo-verification.md).
  hasVerifiedPhoto: boolean | null | undefined
  drinks_min: number | null | undefined
  drinks_max: number | null | undefined
  // Big Five personality filters (0-100 range)
  big5_openness_min: number | null | undefined
  big5_openness_max: number | null | undefined
  big5_conscientiousness_min: number | null | undefined
  big5_conscientiousness_max: number | null | undefined
  big5_extraversion_min: number | null | undefined
  big5_extraversion_max: number | null | undefined
  big5_agreeableness_min: number | null | undefined
  big5_agreeableness_max: number | null | undefined
  big5_neuroticism_min: number | null | undefined
  big5_neuroticism_max: number | null | undefined
} & {
  [K in OptionTableKey]: string[]
} & Pick<
    ProfileRow,
    | 'pref_relation_styles'
    | 'pref_romantic_styles'
    | 'diet'
    | 'political_beliefs'
    | 'relationship_status'
    | 'languages'
    | 'is_smoker'
    | 'has_disability'
    | 'has_chronic_illness'
    | 'covid_conscious'
    | 'psychedelics_intention'
    | 'cannabis_intention'
    | 'psychedelics_pref'
    | 'cannabis_pref'
    | 'has_kids'
    | 'pref_gender'
    | 'pref_age_min'
    | 'pref_age_max'
    | 'religion'
    | 'orientation'
    | 'neurotype'
  >

/** The thresholds the compatibility filter offers, in percent. */
export const COMPATIBILITY_MIN_CHOICES = [50, 60, 70, 80, 90] as const

export const orderProfiles = (profiles: Profile[], starredUserIds: string[] | undefined) => {
  if (!profiles) return

  let s = cloneDeep(profiles)

  if (starredUserIds) {
    s = filterDefined([
      ...starredUserIds.map((id) => s.find((l) => l.user_id === id)),
      ...s.filter((l) => !starredUserIds.includes(l.user_id)),
    ])
  }

  // s = alternateWomenAndMen(s)

  return s
}
export const initialFilters: Partial<FilterFields> = {
  geodbCityIds: undefined,
  lat: undefined,
  lon: undefined,
  radius: undefined,
  country: undefined,
  raised_in_lat: undefined,
  raised_in_lon: undefined,
  raised_in_radius: undefined,
  name: undefined,
  genders: undefined,
  education_levels: undefined,
  pref_age_max: undefined,
  pref_age_min: undefined,
  has_kids: undefined,
  wants_kids_range_min: undefined,
  wants_kids_range_max: undefined,
  twoWay: undefined,
  compatibility_min: undefined,
  space: undefined,
  verified_only: undefined,
  include_covid_open: undefined,
  is_smoker: undefined,
  has_disability: undefined,
  has_chronic_illness: undefined,
  covid_conscious: undefined,
  exercise: undefined,
  psychedelics: undefined,
  cannabis: undefined,
  psychedelics_intention: undefined,
  cannabis_intention: undefined,
  psychedelics_pref: undefined,
  cannabis_pref: undefined,
  pref_relation_styles: undefined,
  pref_romantic_styles: undefined,
  diet: undefined,
  political_beliefs: undefined,
  interests: undefined,
  causes: undefined,
  work: undefined,
  relationship_status: undefined,
  languages: undefined,
  religion: undefined,
  orientation: undefined,
  neurotype: undefined,
  mbti: undefined,
  pref_gender: undefined,
  shortBio: undefined,
  // Was missing, and this list is what `pickKnownFilters` keeps: so "Has photos" was saved and then
  // dropped before it reached the search, the filter count or its own checkbox, which never ticked.
  hasPhoto: undefined,
  hasVerifiedPhoto: undefined,
  drinks_min: undefined,
  drinks_max: undefined,
  big5_openness_min: undefined,
  big5_openness_max: undefined,
  big5_conscientiousness_min: undefined,
  big5_conscientiousness_max: undefined,
  big5_extraversion_min: undefined,
  big5_extraversion_max: undefined,
  big5_agreeableness_min: undefined,
  big5_agreeableness_max: undefined,
  big5_neuroticism_min: undefined,
  big5_neuroticism_max: undefined,
  last_active: undefined,
  // Compatibility first: the number the grid is built around is also its default order. Members who are
  // not looking for matches, and anyone without a profile to score against, get newest-first instead
  // (`useFilters`, and the server falls back the same way when there is no one to be compatible with).
  orderBy: 'compatibility_score',
}

export const FilterKeys = Object.keys(initialFilters) as (keyof FilterFields)[]

/**
 * Drops anything that is not a filter any more.
 *
 * A search outlives the code that wrote it: it is persisted in a browser's localStorage and in
 * `bookmarked_searches.search_filters`, so a field removed from the app keeps arriving from old data
 * indefinitely. `get-profiles` validates its props strictly, so a single stale key would fail the
 * whole search rather than being quietly ignored.
 */
export const pickKnownFilters = (
  filters: Partial<FilterFields> | null | undefined,
): Partial<FilterFields> => pick(filters ?? {}, FilterKeys)

/**
 * Filters that are set on every search and narrow nobody: sort order, and the flag that *widens* the
 * results to incomplete profiles.
 */
const NON_NARROWING_FILTER_KEYS: string[] = ['orderBy', 'shortBio']

/**
 * The language filter is pre-set to the signup locale rather than chosen, so for the English majority
 * it is furniture, not a decision — and English is the language most of the directory speaks anyway,
 * so it narrows almost nobody. Picking a *different* language is a real choice and still counts.
 */
const DEFAULT_LANGUAGE_FILTER = 'english'

/**
 * Whether a search actually asks for someone in particular.
 *
 * A saved search with nothing set matches every new member, so it fires on every signup forever —
 * which is not an alert, it is a subscription to the whole directory. Worse, it makes the signal
 * useless: "their saved search matched" stops meaning anything once it matches everyone.
 *
 * Shared by the save button, the endpoint behind it, and the alert job, so all three agree on what
 * counts as a search rather than each deciding separately.
 */
export const hasSearchCriteria = (
  filters: Partial<FilterFields> | null | undefined,
  location?: unknown,
): boolean => {
  // A location filter is a constraint in its own right, and is stored outside search_filters.
  if (location) return true
  if (!filters || typeof filters !== 'object') return false

  return Object.entries(filters).some(([key, value]) => {
    if (NON_NARROWING_FILTER_KEYS.includes(key)) return false
    if (value === undefined || value === null || value === '') return false
    if (key === 'languages' && Array.isArray(value)) {
      return value.some((language) => language !== DEFAULT_LANGUAGE_FILTER)
    }
    if (Array.isArray(value)) return value.length > 0
    return true
  })
}

export type OriginLocation = {id: string; name: string | null; lat: number; lon: number}
