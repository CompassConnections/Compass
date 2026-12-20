import {FilterFields} from 'common/filters'
import {FilterSwitchRow} from 'web/components/filters/filter-switch-row'
import {useT} from 'web/lib/locale'

/**
 * "Main photo verified", a switch row of the Advanced group, under "Has photos"
 * (docs/photo-verification.md §5.3). The line under the name says what was checked, so the filter
 * is not read as "verified people".
 */
export function VerifiedPhotoFilter(props: {
  filters: Partial<FilterFields>
  updateFilter: (newState: Partial<FilterFields>) => void
}) {
  const {filters, updateFilter} = props
  const t = useT()

  return (
    <FilterSwitchRow
      label={t('filter.has_verified_photo', 'Main photo verified')}
      help={t('filter.has_verified_photo.help', 'Matched with a live selfie')}
      on={filters.hasVerifiedPhoto ?? false}
      setOn={(on) => updateFilter({hasVerifiedPhoto: on ? true : undefined})}
      testId="advanced-verified-photo"
    />
  )
}
