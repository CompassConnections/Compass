import {CheckIcon, XMarkIcon} from '@heroicons/react/24/outline'
import {UserIcon} from '@heroicons/react/24/solid'
import {QuestionWithStats} from 'common/api/types'
import {Row as rowFor} from 'common/supabase/utils'
import {Fragment} from 'react'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {Linkify} from 'web/components/widgets/linkify'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

import {IMPORTANCE_CHOICES} from './answer-compatibility-question-content'

type Answer = rowFor<'compatibility_answers'>

// One person's side of the comparison: who they are, and what they answered.
export type ComparedSide = {
  name: string
  answer: Answer
  isYou?: boolean
}

const headerClass = 'items-start gap-1.5 row-start-1 min-w-0 self-end pb-2 border-b'
// Sentence case, no tracking: uppercase labels run long in German and French (ui-guidelines §3).
const labelClass = 'text-caption font-semibold truncate'
const cellClass =
  'flex min-w-0 items-center gap-2 rounded-field border px-2.5 py-2.5 text-left text-small sm:text-small'
const markerClass = 'flex size-icon-sm shrink-0 items-center justify-center border-2'

// Both columns mark their answer in ink. They were amber for you and sage for them, but `success`
// green means "this went well", and here it filled the other person's answer inside a "No match"
// result. The column heading already says whose answer it is, so colour is left for the one thing
// that needs it: the red edge on an answer the other side does not accept.
const INK = {
  text: 'text-fg',
  rule: 'border-line-strong',
  cell: 'border-line-strong bg-surface-sunken text-fg',
  marker: 'border-primary bg-primary text-fg-on-primary',
  dot: 'bg-fg-on-primary',
}
type Tone = typeof INK

/**
 * Two answers to the same prompt, side by side — the read-only twin of `AnswerMatrix`, which is
 * where both people filled them in. One column per person, one row per option, laid out in a
 * single grid so an option sits exactly opposite itself even when a label wraps.
 *
 * Each column is about one person's answer: the round marker is that answer, in their color, and
 * the square ticks are what the *other* person accepts, in the other's color. So a column reads as
 * a single check — does the dot land on a tick? — and a miss is outlined in dashed red. With only
 * one answer to show, the ticks are that person's own accepted answers.
 */
export function AnswerComparison(props: {
  question: QuestionWithStats
  sides: [ComparedSide] | [ComparedSide, ComparedSide]
}) {
  const {question, sides} = props
  const t = useT()
  const options = sortedOptions(question)
  if (!options) return null
  const compared = sides.length === 2
  const tones = sideTones(sides)

  return (
    <Col className="gap-2">
      <Legend compared={compared} />
      {/* No panel around the grid: the dialog is already the card, and a box here put the option
          cells three boxes deep. */}
      <div>
        <div
          className={cn(
            'grid items-stretch gap-x-2 gap-y-2 sm:gap-x-3',
            compared ? 'grid-cols-2' : 'grid-cols-1',
          )}
        >
          {sides.map((side, col) => {
            const tone = tones[col]
            const other = compared ? sides[1 - col] : undefined
            const accepted = other?.answer.pref_choices?.includes(side.answer.multiple_choice)
            return (
              <Col key={col} style={{gridColumn: col + 1}} className={cn(tone.rule, headerClass)}>
                <Row className="min-w-0 items-center gap-1.5">
                  <UserIcon className={cn('size-icon-xs shrink-0', tone.text)} />
                  <span className={cn(tone.text, labelClass)}>
                    {side.isYou ? t('answers.comparison.you', 'You') : side.name}
                  </span>
                </Row>
                <span className="text-fg-muted text-caption">
                  <ImportanceLabel importance={side.answer.importance} />
                </span>
                {other && (
                  <Row
                    className={cn(
                      'items-center gap-1 text-caption',
                      accepted ? 'text-fg-muted' : 'text-danger-fg',
                    )}
                  >
                    {accepted ? (
                      <CheckIcon className="size-icon-xs shrink-0" strokeWidth={2.5} />
                    ) : (
                      <XMarkIcon className="size-icon-xs shrink-0" strokeWidth={2.5} />
                    )}
                    <span className="min-w-0">
                      {/* Says whose answer it is. "This answer" under your own column read as a
                          statement about the column, and the two lines looked like the same claim
                          made twice. "This answer" survives only when neither side is you. */}
                      {accepted
                        ? other.isYou
                          ? t(
                              'answers.comparison.you_accept_theirs',
                              "You accept {name}'s answer",
                              {
                                name: side.name,
                              },
                            )
                          : side.isYou
                            ? t(
                                'answers.comparison.user_accepts_yours',
                                '{name} accepts your answer',
                                {name: other.name},
                              )
                            : t('answers.comparison.user_accepts', '{name} accepts this answer', {
                                name: other.name,
                              })
                        : other.isYou
                          ? t(
                              'answers.comparison.you_reject_theirs',
                              "You don't accept {name}'s answer",
                              {name: side.name},
                            )
                          : side.isYou
                            ? t(
                                'answers.comparison.user_rejects_yours',
                                "{name} doesn't accept your answer",
                                {name: other.name},
                              )
                            : t(
                                'answers.comparison.user_rejects',
                                "{name} doesn't accept this answer",
                                {name: other.name},
                              )}
                    </span>
                  </Row>
                )}
              </Col>
            )
          })}

          {options.map(([label, value], row) => (
            <Fragment key={label}>
              {sides.map((side, col) => {
                const tone = tones[col]
                // Whose accepted answers tick this column: the other person's, or — alone — their own.
                const judge = compared ? sides[1 - col] : side
                const judgeTone = compared ? tones[1 - col] : tone
                const isAnswer = side.answer.multiple_choice === value
                const isAccepted = !!judge.answer.pref_choices?.includes(value)
                return (
                  <div
                    key={col}
                    style={{gridRow: row + 2, gridColumn: col + 1}}
                    className={cn(
                      isAnswer
                        ? cn(tone.cell, 'font-medium')
                        : isAccepted
                          ? 'border-line bg-surface text-fg'
                          : 'border-line/60 text-fg-subtle',
                      compared &&
                        isAnswer &&
                        !isAccepted &&
                        // Full strength: at 70% the dashes were close to invisible in dark.
                        'border-dashed border-danger! ring-1 ring-danger/50',
                      cellClass,
                    )}
                  >
                    <span
                      className={cn(
                        'rounded-full',
                        isAnswer ? tone.marker : 'border-line',
                        markerClass,
                      )}
                    >
                      {isAnswer && <span className={cn(tone.dot, 'size-1.5 rounded-full')} />}
                    </span>
                    <span className="min-w-0 flex-1 wrap-break-word">{label}</span>
                    <span
                      className={cn(
                        'rounded-detail',
                        isAccepted ? judgeTone.marker : 'border-line',
                        markerClass,
                      )}
                    >
                      {isAccepted && <CheckIcon className="size-2.5" strokeWidth={3.5} />}
                    </span>
                  </div>
                )
              })}
            </Fragment>
          ))}
        </div>
      </div>
      <ComparisonNotes sides={sides} tones={tones} />
    </Col>
  )
}

// One tone per side. Both are ink now; the per-side list stays so a column can be told apart again
// without touching the grid.
function sideTones(sides: ComparedSide[]): Tone[] {
  return sides.map(() => INK)
}

function Legend(props: {compared: boolean}) {
  const {compared} = props
  const t = useT()
  return (
    <Row className="text-fg-muted flex-wrap items-center gap-x-4 gap-y-1 text-caption">
      <Row className="items-center gap-1.5">
        {/* The same marks as the grid draws, so the legend shows the thing it explains. */}
        <span className={cn(INK.marker, 'rounded-full', markerClass)}>
          <span className={cn(INK.dot, 'size-1.5 rounded-full')} />
        </span>
        {t('answers.comparison.legend_answer', 'Answer')}
      </Row>
      <Row className="items-center gap-1.5">
        <span className={cn(INK.marker, 'rounded-detail', markerClass)}>
          <CheckIcon className="size-2.5" strokeWidth={3.5} />
        </span>
        {compared
          ? t('answers.comparison.legend_accepted_by_other', 'Accepted by the other person')
          : t('answers.comparison.legend_accepts', 'Answers they accept')}
      </Row>
    </Row>
  )
}

/**
 * What each person wrote about the prompt, after the grid — the options say *what*, these say
 * *why*, and that is usually the part worth starting a conversation from. Same serif italic as the
 * explanation on the profile itself, and now the same `fg` and `max-w-lg` too: it was `fg-muted`,
 * quieter here than the same sentence on the profile, and ran the full width of the dialog.
 */
function ComparisonNotes(props: {sides: ComparedSide[]; tones: Tone[]}) {
  const {sides, tones} = props
  const t = useT()
  // Theirs before yours: you know what you wrote, so the note worth reading comes first.
  const withNotes = sides
    .map((side, i) => ({side, tone: tones[i]}))
    .reverse()
    .filter(({side}) => side.answer.explanation?.trim())
  if (withNotes.length === 0) return null

  return (
    <Col className="mt-3 gap-3">
      <span className={cn('text-fg-muted', labelClass)}>
        {t('answers.comparison.notes', 'Thoughts')}
      </span>
      {withNotes.map(({side, tone}, i) => (
        // A coloured left rule, not another box inside the dialog.
        <Col key={i} className={cn(tone.rule, 'gap-1 border-l-2 py-0.5 pl-3')}>
          <Row className="items-center gap-1.5">
            <UserIcon className={cn('size-icon-xs shrink-0', tone.text)} />
            <span className={cn(tone.text, labelClass)}>
              {side.isYou ? t('answers.comparison.you', 'You') : side.name}
            </span>
          </Row>
          <div className="text-body font-heading text-fg max-w-lg whitespace-pre-line italic">
            <Linkify text={`“${side.answer.explanation!.trim()}”`} />
          </div>
        </Col>
      ))}
    </Col>
  )
}

export function ImportanceLabel(props: {importance: number}) {
  const {importance} = props
  const t = useT()
  const key = Object.keys(IMPORTANCE_CHOICES).find(
    (choice) => IMPORTANCE_CHOICES[choice as keyof typeof IMPORTANCE_CHOICES] === importance,
  )
  return <>{t(`answers.importance.${importance}`, sentenceCase(key ?? ''))}</>
}

// The importance names are keys in `IMPORTANCE_CHOICES` and typed into tests in title case; on screen
// they are labels, and labels are sentence case.
export const sentenceCase = (label: string) => label.charAt(0) + label.slice(1).toLowerCase()

function sortedOptions(question: QuestionWithStats) {
  const {multiple_choice_options} = question
  if (!multiple_choice_options) return null
  return Object.entries(multiple_choice_options as Record<string, number>).sort(
    (a, b) => a[1] - b[1],
  )
}
