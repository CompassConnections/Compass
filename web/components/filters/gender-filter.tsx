import {GENDERS} from 'common/choices'
import {FilterFields} from 'common/filters'
import {DEFAULT_GENDERS, Gender, TRANS_GENDERS} from 'common/gender'
import {Profile} from 'common/profiles/profile'
import {invert} from 'lodash'
import {useState} from 'react'
import {MultiCheckbox} from 'web/components/multi-checkbox'
import {ShowMoreOptions} from 'web/components/widgets/show-more-options'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

export function GenderFilterText(props: {gender: Gender[] | undefined; highlightedClass?: string}) {
  const {gender, highlightedClass} = props

  const t = useT()
  if (!gender || gender.length < 1) {
    return (
      <span className={cn('font-semibold', highlightedClass)}>
        {t('filter.gender.any', 'Gender')}
      </span>
    )
  }
  // Words, at every width. This used to be the gender symbols, with the word "genders" after them
  // only from `sm` up: on a phone an active section read as three glyphs and nothing else. One or
  // two genders are named; more than that is a count, which is what fits beside the section's name.
  const englishNames = invert(GENDERS)
  return (
    <span className={cn('font-semibold', highlightedClass)}>
      {gender.length > 2
        ? t('filter.n_selected', '{count} selected', {count: String(gender.length)})
        : gender.map((g) => t(`profile.gender.${g}`, englishNames[g] ?? g)).join(', ')}
    </span>
  )
}

export function GenderFilter(props: {
  filters: Partial<FilterFields>
  updateFilter: (newState: Partial<FilterFields>) => void
  profile?: Profile | null
}) {
  const {filters, updateFilter, profile} = props
  const t = useT()
  const selected = filters.genders ?? []
  // Trans women and trans men are their own options, kept behind a link so the row reads Women / Men /
  // Non-binary for everyone who is not looking for them. Open from the start when one is already
  // selected (there has to be a checkbox to untick) or when the viewer is trans themselves.
  const hasTransSelected =
    selected.some((v) => TRANS_GENDERS.includes(v)) ||
    (!!profile?.gender && TRANS_GENDERS.includes(profile.gender))
  const [showAll, setShowAll] = useState(hasTransSelected)

  const visibleChoices = Object.fromEntries(
    Object.entries(GENDERS).filter(
      ([, v]) => showAll || DEFAULT_GENDERS.includes(v) || selected.includes(v),
    ),
  )

  return (
    <MultiCheckbox
      selected={selected}
      choices={visibleChoices}
      translationPrefix={'profile.gender'}
      onChange={(c) => {
        updateFilter({genders: c})
      }}
      trailing={
        !showAll && (
          <ShowMoreOptions
            label={t('profile.gender.show_trans', 'Show trans genders')}
            onClick={() => setShowAll(true)}
          />
        )
      }
    />
  )
}
