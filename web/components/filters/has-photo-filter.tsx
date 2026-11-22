import {FilterFields} from 'common/filters'
import {Row} from 'web/components/layout/row'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

export function HasPhotoFilter(props: {
  filters: Partial<FilterFields>
  updateFilter: (newState: Partial<FilterFields>) => void
}) {
  const {filters, updateFilter} = props
  const t = useT()

  const label = t('filter.has_photo', 'Has photos')
  const on = filters.hasPhoto ?? false

  return (
    <Row className={cn('mx-2 cursor-pointer items-center', on && 'font-semibold')}>
      <input
        id={label}
        type="checkbox"
        className="border-line bg-surface dark:border-line-strong text-accent-fg focus:ring-focus size-icon-sm rounded-detail hover:bg-surface-sunken cursor-pointer"
        checked={on}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
          updateFilter({hasPhoto: e.target.checked ? true : undefined})
        }
      />
      <label htmlFor={label} className={cn('text-fg-muted ml-2')}>
        {label}
      </label>
    </Row>
  )
}
