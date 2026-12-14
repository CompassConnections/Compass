import {GENDERS} from 'common/choices'
import {FilterFields} from 'common/filters'
import {collapseTransGenders, Gender} from 'common/gender'
import {invert} from 'lodash'
import {GendersPicker} from 'web/components/genders-picker'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

export function GenderFilterText(props: {gender: Gender[] | undefined; highlightedClass?: string}) {
  const {gender, highlightedClass} = props

  const t = useT()
  if (!gender || gender.length < 1) {
    return (
      <span className={cn('font-semibold', highlightedClass)}>
        {t('filter.gender.any', 'Gender')}
      </span>
    )
  }
  // Words, at every width. This used to be the gender symbols, with the word "genders" after them
  // only from `sm` up: on a phone an active section read as three glyphs and nothing else. One or
  // two genders are named; more than that is a count, which is what fits beside the section's name.
  // With the "Trans too" switch on it is a count as well, of what is lit in the section: Woman, Man
  // and the switch are "3 selected". Named, it was "Woman, Man (cis and trans)", and the rail leaves
  // this line room for about twelve letters: the part that said the switch was on was the part cut off.
  const englishNames = invert(GENDERS)
  const shown = collapseTransGenders(gender)
  const withSwitch = shown.some((g) => g.includingTrans)
  return (
    <span className={cn('font-semibold', highlightedClass)}>
      {withSwitch || shown.length > 2
        ? t('filter.n_selected', '{count} selected', {
            count: String(shown.length + (withSwitch ? 1 : 0)),
          })
        : shown
            .map((g) => t(`profile.gender.${g.gender}`, englishNames[g.gender] ?? g.gender))
            .join(', ')}
    </span>
  )
}

export function GenderFilter(props: {
  filters: Partial<FilterFields>
  updateFilter: (newState: Partial<FilterFields>) => void
}) {
  const {filters, updateFilter} = props
  return (
    <GendersPicker
      selected={filters.genders ?? []}
      choices={GENDERS}
      onChange={(c) => {
        updateFilter({genders: c})
      }}
    />
  )
}
