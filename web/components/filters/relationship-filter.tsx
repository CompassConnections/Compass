import {RELATIONSHIP_CHOICES} from 'common/choices'
import {FilterFields} from 'common/filters'
import {MultiCheckbox} from 'web/components/multi-checkbox'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'
import {convertRelationshipType, RelationshipType} from 'web/lib/util/convert-types'
import stringOrStringArrayToText from 'web/lib/util/string-or-string-array-to-text'

export function RelationshipFilterText(props: {
  relationship: RelationshipType[] | undefined
  highlightedClass?: string
}) {
  const {relationship, highlightedClass} = props
  const relationshipLength = (relationship ?? []).length

  const t = useT()
  if (!relationship || relationshipLength < 1) {
    return (
      <span className={cn('text-semibold', highlightedClass)}>
        {t('filter.relationship.any_connection', 'Connection')}
      </span>
    )
  }

  const convertedRelationships = relationship?.map((r) =>
    t(`profile.relationship.${r}`, convertRelationshipType(r)),
  )

  if (relationshipLength > 1) {
    return (
      <span>
        <span className={cn('font-semibold', highlightedClass)}>
          {t('filter.n_selected', '{count} selected', {count: String(relationshipLength)})}
        </span>
      </span>
    )
  }
  return (
    <div>
      <span className={cn('font-semibold', highlightedClass)}>
        {stringOrStringArrayToText({
          text: convertedRelationships,
          capitalizeFirstLetterOption: true,
          t: t,
        })}{' '}
      </span>
    </div>
  )
}

export function RelationshipFilter(props: {
  filters: Partial<FilterFields>
  updateFilter: (newState: Partial<FilterFields>) => void
}) {
  const {filters, updateFilter} = props
  return (
    <MultiCheckbox
      selected={filters.pref_relation_styles ?? []}
      choices={RELATIONSHIP_CHOICES as any}
      translationPrefix={'profile.relationship'}
      onChange={(c) => {
        updateFilter({pref_relation_styles: c})
      }}
    />
  )
}
