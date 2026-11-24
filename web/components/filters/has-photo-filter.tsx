import {FilterFields} from 'common/filters'
import {FilterSwitchRow} from 'web/components/filters/filter-switch-row'
import {useT} from 'web/lib/locale'

// A switch row in the filter list. It was a checkbox inside a section of its own, both called "Has
// photos": two presses and the name twice for one yes or no.
export function HasPhotoFilter(props: {
  filters: Partial<FilterFields>
  updateFilter: (newState: Partial<FilterFields>) => void
}) {
  const {filters, updateFilter} = props
  const t = useT()

  return (
    <FilterSwitchRow
      label={t('filter.has_photo', 'Has photos')}
      on={filters.hasPhoto ?? false}
      setOn={(on) => updateFilter({hasPhoto: on ? true : undefined})}
      testId="advanced-has-photos"
    />
  )
}
