import {RadioGroup} from '@headlessui/react'
import {toKey} from 'common/parsing'
import {
  pillBase,
  pillDisabled,
  pillSelectedSoftWhenChecked,
  pillSelectedWhenChecked,
  pillUnselected,
} from 'web/components/widgets/pill'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

// The pill itself lives in `pill.ts`, shared with MultiCheckbox, so a single-choice control and a
// multi-choice control are the same object. `pillColors` keys off `aria-checked`.
const colorClasses = {
  'indigo-dark': `${pillUnselected} ${pillSelectedWhenChecked}`,
  indigo: `${pillUnselected} ${pillSelectedSoftWhenChecked}`,
}

export {pillBase}
export const pillColors = colorClasses

export type ColorType = keyof typeof colorClasses

export function ChoicesToggleGroup<T extends Record<string, string | number | boolean>>(props: {
  currentChoice: T[keyof T] | undefined | null
  choicesMap: T
  /**
   * The labels in display order, for a map whose labels include whole numbers. JavaScript lists
   * integer-like keys first whatever order the object was written in, so `{None: 0, '1': 1}` would
   * render "1" before "None".
   */
  choiceOrder?: Array<keyof T & string>
  disabled?: boolean
  disabledOptions?: Array<T[keyof T]>
  /** Receives `null` when the selected option is clicked again to clear it. */
  setChoice: (val: T[keyof T] | null) => void
  /** Opt out where the field genuinely has no empty state. */
  allowDeselect?: boolean
  color?: ColorType
  className?: string
  toggleClassName?: string
  children?: React.ReactNode
  translationPrefix?: string
}) {
  const {
    currentChoice,
    setChoice,
    disabled,
    disabledOptions,
    choicesMap,
    choiceOrder,
    color = 'indigo-dark',
    className,
    children,
    toggleClassName,
    translationPrefix,
    allowDeselect = true,
  } = props
  const t = useT()
  // Object.entries(choicesMap).map(([choiceKey, choice]) => (
  //   console.log(`${translationPrefix}.${toKey(String(choice))}`)
  // ))
  return (
    // No container box. A bordered well holding segments was a second selection language sitting
    // beside the pills that MultiCheckbox renders — and on the profile form the two appear within a
    // few hundred pixels of each other. Free-floating pills, styled to match, are the one language.
    <RadioGroup
      className={cn(
        'flex flex-row flex-wrap gap-2',
        disabled && 'cursor-not-allowed!',
        // Last, so a caller can turn the row into a grid.
        className,
      )}
      // `null`, not `undefined`, for "nothing selected". `undefined` hands the group back to Headless
      // UI's own internal state, and that state remembers any pick made while the field started out
      // empty — so on a blank form, clicking the selected pill cleared the value but left the pill lit.
      value={currentChoice ?? null}
      onChange={setChoice}
      disabled={disabled}
    >
      {(choiceOrder
        ? choiceOrder.map((key) => [key, choicesMap[key]] as const)
        : Object.entries(choicesMap)
      ).map(([choiceKey, choice]) => (
        <RadioGroup.Option
          key={choiceKey}
          value={choice}
          disabled={disabledOptions?.includes(choice as any)}
          // A radio group has no way back to empty: once an answer is picked the field is committed
          // for good, which is wrong on a form where every field is optional. Clicking the selected
          // option clears it. RadioGroup fires no `onChange` when the value is unchanged, so this
          // handler is the only thing that runs on that click.
          onClick={() => {
            if (allowDeselect && choice === currentChoice) setChoice(null)
          }}
          title={
            allowDeselect && choice === currentChoice
              ? t('common.click_to_clear', 'Click to clear')
              : undefined
          }
          // `optionDisabled` covers a single greyed-out choice; `disabled` covers the whole group being
          // off (the feed level while a profile is members-only). Both are read because Headless UI
          // only falls back to the group's state when the option's own `disabled` prop is `undefined`,
          // and `disabledOptions?.includes(...)` returns a hard `false` as soon as that array exists.
          className={({disabled: optionDisabled}) =>
            cn(
              pillBase,
              disabled || optionDisabled
                ? // `!` in `pillDisabled` is load-bearing: `pillBase` sets `cursor-pointer`.
                  pillDisabled
                : colorClasses[color],
              toggleClassName,
            )
          }
        >
          <RadioGroup.Label as="span">
            {translationPrefix
              ? t(`${translationPrefix}.${toKey(String(choice))}`, choiceKey)
              : choiceKey}
          </RadioGroup.Label>
        </RadioGroup.Option>
      ))}
      {children}
    </RadioGroup>
  )
}
