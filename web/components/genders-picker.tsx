import {
  canBeTrans,
  canIncludeTrans,
  DEFAULT_GENDERS,
  joinGender,
  joinGenders,
  ONLY_CIS_FALLBACK,
  splitGenders,
} from 'common/gender'
import {nullifyEmpty} from 'common/util/array'
import {useMemo, useState} from 'react'
import {MultiCheckbox} from 'web/components/multi-checkbox'
import {ModifierPill} from 'web/components/widgets/modifier-pill'
import {ShowMoreOptions} from 'web/components/widgets/show-more-options'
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
 *
 * "Cis and trans separately", a quiet link after the options, opens those five checkboxes for
 * whoever wants a choice the switch cannot say: trans men and not cis men, say (proposal 82 of
 * /vote). Opening them changes nothing: Men ticked is still `male`, now labelled "Men (cis)", so cis
 * stays what a gender means until trans is ticked. "Fewer options" goes back, and is only there
 * while the list is one the switch can say.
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
  // Whether the member asked for the five checkboxes. Kept apart from `exact` so that they do not
  // fold back into three options in the middle of an edit, when the list happens to become one the
  // switch can say (Men (trans) ticked, then Men (cis)).
  const [separate, setSeparate] = useState(!exact)
  const baseChoices = useMemo(
    () =>
      Object.fromEntries(Object.entries(choices).filter(([, v]) => DEFAULT_GENDERS.includes(v))),
    [choices],
  )
  // The five, each trans option right after its base, and the base named "(cis)": next to
  // "Women (trans)", a bare "Women" would read as every woman.
  const separateChoices = useMemo(() => {
    const label = (value: string, fallback: string) => t(`profile.gender.${value}`, fallback)
    const entries = Object.entries(choices)
    return Object.fromEntries(
      entries
        .filter(([, value]) => DEFAULT_GENDERS.includes(value))
        .flatMap(([name, value]) => {
          if (!canBeTrans(value)) return [[label(value, name), value]]
          const transValue = joinGender(value, true)
          const transName = entries.find(([, v]) => v === transValue)?.[0] ?? transValue
          return [
            [t('profile.gender.only_cis', ONLY_CIS_FALLBACK, {gender: label(value, name)}), value],
            [label(transValue, transName), transValue],
          ]
        }),
    )
  }, [choices, t])

  if (separate || !exact) {
    return (
      // Keyed apart from the one below: `MultiCheckbox` remembers every option it was ever given.
      // And by its labels, which it holds the options by: the English ones would stay next to the
      // translated ones once the language's messages have loaded.
      <MultiCheckbox
        key={`five-${Object.keys(separateChoices).join('|')}`}
        selected={selected}
        choices={separateChoices}
        onChange={onChange}
        trailing={
          exact && (
            <ShowMoreOptions
              label={t('profile.gender.fewer_options', 'Fewer options')}
              onClick={() => setSeparate(false)}
            />
          )
        }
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
        <>
          {canIncludeTrans(bases) && (
            <ModifierPill
              checked={trans}
              onChange={(on) => onChange(joinGenders(bases, on))}
              label={t('profile.gender.trans_too', 'Trans too')}
            />
          )}
          <ShowMoreOptions
            label={t('profile.gender.separately', 'Cis and trans separately')}
            onClick={() => setSeparate(true)}
          />
        </>
      }
    />
  )
}
