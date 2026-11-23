import {MBTI_CHOICES} from 'common/choices'
import {FilterFields} from 'common/filters'
import {getSortedOptions} from 'common/util/sorting'
import {MultiCheckbox} from 'web/components/multi-checkbox'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'
import stringOrStringArrayToText from 'web/lib/util/string-or-string-array-to-text'

export function MbtiFilterText(props: {
  options: string[] | undefined
  highlightedClass?: string
  defaultLabel?: string
}) {
  const {options, highlightedClass, defaultLabel} = props
  const t = useT()
  const length = (options ?? []).length

  const label = defaultLabel || t('filter.any', 'Any')

  if (!options || length < 1) {
    return <span className={cn('text-semibold', highlightedClass)}>{label}</span>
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

  const sortedOptions = getSortedOptions(options, MBTI_CHOICES)
  const displayTypes = sortedOptions.map((type) => type.toUpperCase())

  return (
    <div>
      <span className={cn('font-semibold', highlightedClass)}>
        {stringOrStringArrayToText({
          text: displayTypes,
          capitalizeFirstLetterOption: false,
          t: t,
        })}{' '}
      </span>
    </div>
  )
}

export function MbtiFilter(props: {
  filters: Partial<FilterFields>
  updateFilter: (newState: Partial<FilterFields>) => void
}) {
  const {filters, updateFilter} = props

  return (
    <MultiCheckbox
      optionsClassName={'grid grid-cols-2'}
      selected={filters.mbti ?? []}
      choices={MBTI_CHOICES as any}
      translationPrefix={'profile.mbti'}
      onChange={(c) => {
        updateFilter({mbti: c})
      }}
    />
  )
}
