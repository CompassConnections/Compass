import {
  DEFAULT_ORIENTATIONS,
  EXTRA_ORIENTATIONS,
  INVERTED_ORIENTATION_CHOICES,
  ORIENTATION_CHOICES,
} from 'common/choices'
import {FilterFields} from 'common/filters'
import {toKey} from 'common/parsing'
import {Profile} from 'common/profiles/profile'
import {useState} from 'react'
import {MultiCheckbox} from 'web/components/multi-checkbox'
import {ShowMoreOptions} from 'web/components/widgets/show-more-options'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'
import stringOrStringArrayToText from 'web/lib/util/string-or-string-array-to-text'

export function OrientationFilterText(props: {
  options: string[] | undefined
  highlightedClass?: string
}) {
  const {options, highlightedClass} = props
  const length = (options ?? []).length

  const t = useT()

  if (!options || length < 1) {
    return (
      <span className={cn('text-semibold', highlightedClass)}>
        {t('filter.any_orientation', 'Orientation')}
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

  const convertedTypes = options.map((o) =>
    t(`profile.orientation.${toKey(o)}`, INVERTED_ORIENTATION_CHOICES[o] ?? o),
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

export function OrientationFilter(props: {
  filters: Partial<FilterFields>
  updateFilter: (newState: Partial<FilterFields>) => void
  className?: string
  profile?: Profile | null
}) {
  const {filters, updateFilter, className, profile} = props
  const t = useT()
  const selected = ((filters as any).orientation as string[] | undefined) ?? []
  const hasExtendedSelected =
    selected.some((v) => EXTRA_ORIENTATIONS.includes(v as any)) ||
    (profile?.orientation &&
      profile?.orientation.some((v) => EXTRA_ORIENTATIONS.includes(v as any)))
  const [showAll, setShowAll] = useState(hasExtendedSelected)
  // console.log({showAll, hasExtendedSelected, profile})

  const visibleChoices = Object.fromEntries(
    Object.entries(ORIENTATION_CHOICES).filter(
      ([, v]) => showAll || DEFAULT_ORIENTATIONS.includes(v as any) || selected.includes(v),
    ),
  )

  return (
    <MultiCheckbox
      selected={selected}
      choices={visibleChoices}
      translationPrefix={'profile.orientation'}
      onChange={(c) => {
        updateFilter({orientation: c} as any)
      }}
      optionsClassName={className}
      trailing={
        !showAll && (
          <ShowMoreOptions
            label={t('filter.orientation.show_more', 'Show more orientations')}
            onClick={() => setShowAll(true)}
          />
        )
      }
    />
  )
}
