import {ROMANTIC_CHOICES} from 'common/choices'
import {FilterFields} from 'common/filters'
import {toKey} from 'common/parsing'
import {MultiCheckbox} from 'web/components/multi-checkbox'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'
import {convertRomanticTypes, RomanticType} from 'web/lib/util/convert-types'
import stringOrStringArrayToText from 'web/lib/util/string-or-string-array-to-text'

export function RomanticFilterText(props: {
  relationship: RomanticType[] | undefined
  highlightedClass?: string
}) {
  const {relationship, highlightedClass} = props
  const t = useT()
  const length = (relationship ?? []).length

  if (!relationship || length < 1) {
    return (
      <span className={cn('text-semibold', highlightedClass)}>
        {t('filter.any_relationship', 'Relationship style')}
      </span>
    )
  }

  const convertedTypes = relationship.map((r) =>
    t(`profile.romantic.${toKey(r)}`, convertRomanticTypes(r)),
  )

  if (length > 1) {
    return (
      <span>
        <span className={cn('font-semibold', highlightedClass)}>
          {t('filter.n_selected', '{count} selected', {count: String(length)})}
        </span>
      </span>
    )
  }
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

export function RomanticFilter(props: {
  filters: Partial<FilterFields>
  updateFilter: (newState: Partial<FilterFields>) => void
}) {
  const {filters, updateFilter} = props
  return (
    <MultiCheckbox
      selected={filters.pref_romantic_styles ?? []}
      choices={ROMANTIC_CHOICES as any}
      translationPrefix={'profile.romantic'}
      onChange={(c) => {
        updateFilter({pref_romantic_styles: c})
      }}
    />
  )
}
