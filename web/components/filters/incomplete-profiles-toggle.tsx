import {CheckIcon} from '@heroicons/react/24/outline'
import {FilterFields} from 'common/filters'
import {Row} from 'web/components/layout/row'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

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

  const label = t('filter.short_bio_toggle', 'Include incomplete profiles')

  const checked = filters.shortBio || false

  // Styled as a chip, matching the connection filter's OptionChip, so the whole rail reads as one
  // product. Still a real visually-hidden checkbox underneath, so keyboard and screen-reader
  // semantics are unchanged.
  return (
    <Row className="mr-2">
      <label
        className={cn(
          'group relative inline-flex cursor-pointer select-none items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-small font-medium transition-all duration-150',
          'has-focus-visible:ring-2 has-focus-visible:ring-focus has-focus-visible:ring-offset-1 has-focus-visible:ring-offset-surface',
          checked
            ? 'border-primary bg-primary text-fg-on-primary'
            : 'border-line bg-surface text-fg-muted hover:border-accent hover:text-accent-fg',
        )}
      >
        <input
          type="checkbox"
          className="sr-only"
          checked={checked}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
            updateFilter({shortBio: e.target.checked ? true : undefined})
          }
        />
        {checked && <CheckIcon className="size-icon-xs shrink-0" strokeWidth={3} />}
        <span className="whitespace-nowrap">{label}</span>
      </label>
    </Row>
  )
}
