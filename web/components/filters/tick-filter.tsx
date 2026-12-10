import {FilterFields} from 'common/filters'
import {DropdownOptions} from 'web/components/comments/dropdown-menu'
import {useT} from 'web/lib/locale'

/**
 * The three ticks of the "Health and accessibility" section, as filters
 * (docs/covid-conscious-space.md §5). Each has three choices: members who ticked, members who did
 * not, or either. "Did not" is all it can say: the profile form has no "no" to give.
 */
export const TICK_FILTER_KEYS = [
  'has_disability',
  'has_chronic_illness',
  'covid_conscious',
] as const
export type TickFilterKey = (typeof TICK_FILTER_KEYS)[number]

/** The name of each filter, and the words for its two set values, the ones the chips use. */
export function useTickFilterLabels(): Record<
  TickFilterKey,
  {title: string; yes: string; no: string}
> {
  const t = useT()
  return {
    has_disability: {
      title: t('filter.has_disability.title', 'Disability'),
      yes: t('filter.has_disability.yes', 'Disabled'),
      no: t('filter.has_disability.no', 'Not disabled'),
    },
    has_chronic_illness: {
      title: t('filter.has_chronic_illness.title', 'Chronic illness'),
      yes: t('filter.has_chronic_illness.yes', 'Chronically ill'),
      no: t('filter.has_chronic_illness.no', 'Not chronically ill'),
    },
    covid_conscious: {
      title: t('filter.covid_conscious.title', 'COVID precautions'),
      yes: t('filter.covid_conscious.yes', 'Covid-conscious'),
      no: t('filter.covid_conscious.no', 'Not covid-conscious'),
    },
  }
}

/**
 * The value beside the filter's name once it is set: "Yes" or "No". The name is already there
 * ("Disability"), and beside it "Not disabled" was cut to "Not dis…" in the desktop rail. The chips
 * of a search, which stand without the name, say it whole (`filters-format.ts`).
 */
export function TickFilterText(props: {value: boolean | null | undefined}) {
  const {value} = props
  const t = useT()
  if (value == null) return null
  return <span>{value ? t('common.yes', 'Yes') : t('common.no', 'No')}</span>
}

export function TickFilter(props: {
  filterKey: TickFilterKey
  filters: Partial<FilterFields>
  updateFilter: (newState: Partial<FilterFields>) => void
}) {
  const {filterKey, filters, updateFilter} = props
  const t = useT()
  const labels = useTickFilterLabels()[filterKey]
  const value = filters[filterKey]

  return (
    <DropdownOptions
      items={{yes: labels.yes, no: labels.no, either: t('common.either', 'Either')}}
      activeKey={value == null ? 'either' : value ? 'yes' : 'no'}
      onClick={(choice) =>
        updateFilter({[filterKey]: choice === 'either' ? undefined : choice === 'yes'})
      }
    />
  )
}
