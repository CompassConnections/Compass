import {RELIGION_CHOICES} from 'common/choices'
import {FilterFields} from 'common/filters'
import {toKey} from 'common/parsing'
import {getSortedOptions} from 'common/util/sorting'
import {MultiCheckbox} from 'web/components/multi-checkbox'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'
import {convertReligionTypes} from 'web/lib/util/convert-types'
import stringOrStringArrayToText from 'web/lib/util/string-or-string-array-to-text'

export function ReligionFilterText(props: {
  options: string[] | undefined
  highlightedClass?: string
}) {
  const {options, highlightedClass} = props
  const length = (options ?? []).length

  const t = useT()

  if (!options || length < 1) {
    return (
      <span className={cn('text-semibold', highlightedClass)}>
        {t('filter.any_religion', 'Religion')}
      </span>
    )
  }

  if (length > 2) {
    return (
      <span>
        <span className={cn('font-semibold', highlightedClass)}>
          {t('filter.n_selected', '{count} selected', {count: String(length)})}
        </span>
      </span>
    )
  }

  const sortedOptions = getSortedOptions(options, RELIGION_CHOICES)
  const convertedTypes = sortedOptions.map((r) =>
    t(`profile.religion.${toKey(r)}`, convertReligionTypes(r as any)),
  )

  return (
    <div>
      <span className={cn('font-semibold', highlightedClass)}>
        {stringOrStringArrayToText({
          text: convertedTypes,
          capitalizeFirstLetterOption: true,
          t: t,
        })}{' '}
      </span>
    </div>
  )
}

export function ReligionFilter(props: {
  filters: Partial<FilterFields>
  updateFilter: (newState: Partial<FilterFields>) => void
  className?: string
}) {
  const {filters, updateFilter, className} = props
  return (
    <>
      <MultiCheckbox
        selected={filters.religion ?? []}
        choices={RELIGION_CHOICES}
        translationPrefix={'profile.religion'}
        onChange={(c) => {
          updateFilter({religion: c})
        }}
        optionsClassName={className}
      />
    </>
  )
}
