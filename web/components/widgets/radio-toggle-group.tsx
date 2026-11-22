import {RadioGroup} from '@headlessui/react'
import clsx from 'clsx'
import {orderBy} from 'lodash'

import {Row} from '../layout/row'

export function RadioToggleGroup(props: {
  currentChoice: number
  choicesMap: Record<string, number>
  setChoice: (p: number) => void
  className?: string
  toggleClassName?: string
  indexColors?: Record<number, string>
}) {
  const {currentChoice, setChoice, choicesMap, className, toggleClassName, indexColors} = props

  const orderedChoicesMap = orderBy(Object.entries(choicesMap), ([_, choice]) => choice)

  const length = orderedChoicesMap.length
  return (
    <Row className="text-ink-600 mb-6 items-center gap-3 text-sm">
      {orderedChoicesMap[0][0]}
      <RadioGroup
        className={clsx(
          className,
          `flex w-full flex-row justify-between gap-2 rounded-md p-1 text-xs`,
        )}
        value={currentChoice}
        onChange={setChoice}
      >
        {orderedChoicesMap.map(([choiceKey, choice], index) => (
          <RadioGroup.Option
            onClick={() => {
              if (currentChoice == choice) {
                setChoice(-1)
              }
            }}
            aria-label={choiceKey}
            key={choiceKey}
            value={choice}
            data-testid={`compatibility-question-importance-${choice}`}
            className={({disabled}) =>
              clsx(
                disabled ? 'cursor-not-allowed' : 'cursor-pointer ',
                ' mx-auto h-5 w-5 rounded-full ring-1 transition-all aria-checked:ring-8',
                // Tailwind 4 dropped `bg-opacity-*` / `ring-opacity-*`, so the opacity is part of each
                // colour class: 20% fill and 70% ring at rest, solid fill and 40% ring when checked.
                // `indexColors` entries have to carry their own opacities the same way.
                disabled
                  ? 'bg-ink-400/20 ring-ink-400/70 aria-checked:bg-ink-400 aria-checked:ring-ink-400/40'
                  : indexColors
                    ? indexColors[index]
                    : index == 0
                      ? 'bg-rose-600/20 ring-rose-600/70 aria-checked:bg-rose-600 aria-checked:ring-rose-600/40 dark:bg-rose-500/20 dark:ring-rose-500/70 dark:aria-checked:bg-rose-500 dark:aria-checked:ring-rose-500/40'
                      : index == 1
                        ? 'bg-rose-400/20 ring-rose-400/70 aria-checked:bg-rose-400 aria-checked:ring-rose-400/40'
                        : index == 2
                          ? 'bg-stone-400/20 ring-stone-400/70 aria-checked:bg-stone-400 aria-checked:ring-stone-400/40 dark:bg-stone-500/20 dark:ring-stone-500/70 dark:aria-checked:bg-stone-500 dark:aria-checked:ring-stone-500/40'
                          : index == 3
                            ? 'bg-teal-300/20 ring-teal-300/70 aria-checked:bg-teal-300 aria-checked:ring-teal-300/40 dark:bg-teal-200/20 dark:ring-teal-200/70 dark:aria-checked:bg-teal-200 dark:aria-checked:ring-teal-200/40'
                            : 'bg-teal-400/20 ring-teal-400/70 aria-checked:bg-teal-400 aria-checked:ring-teal-400/40',

                toggleClassName,
              )
            }
          />
        ))}
      </RadioGroup>
      {orderedChoicesMap[length - 1][0]}
    </Row>
  )
}
