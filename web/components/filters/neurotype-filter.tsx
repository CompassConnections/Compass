import {
  DEFAULT_NEUROTYPES,
  EXTRA_NEUROTYPES,
  INVERTED_NEUROTYPE_CHOICES,
  NEUROTYPE_CHOICES,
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

export function NeurotypeFilterText(props: {
  options: string[] | undefined
  highlightedClass?: string
}) {
  const {options, highlightedClass} = props
  const length = (options ?? []).length

  const t = useT()

  if (!options || length < 1) {
    return (
      <span className={cn('text-semibold', highlightedClass)}>
        {t('filter.any_neurotype', 'Neurotype')}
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
    t(`profile.neurotype.${toKey(o)}`, INVERTED_NEUROTYPE_CHOICES[o] ?? o),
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

export function NeurotypeFilter(props: {
  filters: Partial<FilterFields>
  updateFilter: (newState: Partial<FilterFields>) => void
  className?: string
  profile?: Profile | null
}) {
  const {filters, updateFilter, className, profile} = props
  const t = useT()
  const selected = ((filters as any).neurotype as string[] | undefined) ?? []
  const hasExtendedSelected =
    selected.some((v) => EXTRA_NEUROTYPES.includes(v as any)) ||
    (profile?.neurotype && profile?.neurotype.some((v) => EXTRA_NEUROTYPES.includes(v as any)))
  const [showAll, setShowAll] = useState(hasExtendedSelected)

  const visibleChoices = Object.fromEntries(
    Object.entries(NEUROTYPE_CHOICES).filter(
      ([, v]) => showAll || DEFAULT_NEUROTYPES.includes(v as any) || selected.includes(v),
    ),
  )

  return (
    <MultiCheckbox
      selected={selected}
      choices={visibleChoices}
      translationPrefix={'profile.neurotype'}
      onChange={(c) => {
        updateFilter({neurotype: c} as any)
      }}
      optionsClassName={className}
      trailing={
        !showAll && (
          <ShowMoreOptions
            label={t('filter.neurotype.show_more', 'Show more neurotypes')}
            onClick={() => setShowAll(true)}
          />
        )
      }
    />
  )
}
