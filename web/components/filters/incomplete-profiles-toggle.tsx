import {FilterFields} from 'common/filters'
import {FilterSwitchRow} from 'web/components/filters/filter-switch-row'
import {useT} from 'web/lib/locale'

export function IncompleteProfilesToggle(props: {
  filters: Partial<FilterFields>
  updateFilter: (newState: Partial<FilterFields>) => void
  hidden: boolean
}) {
  const {filters, updateFilter, hidden} = props
  const t = useT()
  if (hidden) {
    return <></>
  }

  // Styled as a chip, matching the connection filter's OptionChip, so the whole rail reads as one
  // product. Still a real visually-hidden checkbox underneath, so keyboard and screen-reader
  // semantics are unchanged.
  // No longer a chip: a chip is how this panel draws one choice among several, and unselected it was
  // grey text in a hairline outline, which read as a disabled button. It is a switch row now, like
  // "Has photos" above it, with a line saying what "incomplete" means (`get-profiles` leaves out a
  // profile with a bio under the minimum length and no headline unless this is on).
  return (
    <FilterSwitchRow
      label={t('filter.short_bio_toggle', 'Include incomplete profiles')}
      help={t('filter.short_bio_toggle.help', 'Short bio and no headline')}
      on={filters.shortBio || false}
      setOn={(on) => updateFilter({shortBio: on ? true : undefined})}
      testId="advanced-incomplete-profiles"
    />
  )
}
