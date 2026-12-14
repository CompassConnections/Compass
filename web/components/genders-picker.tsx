import {canIncludeTrans, DEFAULT_GENDERS, joinGenders, splitGenders} from 'common/gender'
import {nullifyEmpty} from 'common/util/array'
import {useMemo} from 'react'
import {MultiCheckbox} from 'web/components/multi-checkbox'
import {ModifierPill} from 'web/components/widgets/modifier-pill'
import {useT} from 'web/lib/locale'

/**
 * Picks several genders: who a member wants to meet, or whose profiles a search shows.
 *
 * Women / Men / Non-binary, and next to them one "Trans too" switch, off until it is pressed: Women
 * alone is stored `female`, Women with the switch is `female` and `trans-woman`. The switch is always
 * in sight once Women or Men is ticked, so leaving trans people out is something the member can see
 * they are doing. It used to be two more checkboxes behind a "Show trans genders" link, which nobody
 * who read "Women" as every woman had a reason to open.
 *
 * A stored list the switch cannot say (only trans women, say) is shown as the five checkboxes
 * instead, so it can be kept or edited as it is; see `splitGenders`.
 */
export function GendersPicker(props: {
  selected: string[]
  onChange: (selected: string[] | null) => void
  /** Label → value for the five genders: `GENDERS`, or `GENDERS_PLURAL` where the plural reads better. */
  choices: Record<string, string>
}) {
  const {selected, onChange, choices} = props
  const t = useT()
  const {bases, trans, exact} = splitGenders(selected)
  const baseChoices = useMemo(
    () =>
      Object.fromEntries(Object.entries(choices).filter(([, v]) => DEFAULT_GENDERS.includes(v))),
    [choices],
  )

  if (!exact) {
    return (
      // Keyed apart from the one below: `MultiCheckbox` remembers every option it was ever given.
      <MultiCheckbox
        key="five"
        selected={selected}
        choices={choices}
        translationPrefix="profile.gender"
        onChange={onChange}
      />
    )
  }

  return (
    <MultiCheckbox
      key="three"
      selected={bases}
      choices={baseChoices}
      translationPrefix="profile.gender"
      onChange={(picked) => onChange(nullifyEmpty(joinGenders(picked ?? [], trans)))}
      trailing={
        // Only next to Women or Men: with neither ticked there is nothing for it to add, and in a
        // search with no gender chosen it would read as if trans people were being left out.
        canIncludeTrans(bases) && (
          <ModifierPill
            checked={trans}
            onChange={(on) => onChange(joinGenders(bases, on))}
            label={t('profile.gender.trans_too', 'Trans too')}
          />
        )
      }
    />
  )
}
