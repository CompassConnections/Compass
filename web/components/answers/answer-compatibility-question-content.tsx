import {ArrowRightIcon, CheckIcon, InformationCircleIcon} from '@heroicons/react/24/outline'
import {UserGroupIcon, UserIcon} from '@heroicons/react/24/solid'
import {QuestionWithStats} from 'common/api/types'
import {Row as rowFor} from 'common/supabase/utils'
import {User} from 'common/user'
import {shortenNumber} from 'common/util/format'
import {omit, sortBy} from 'lodash'
import {Fragment, useId, useState} from 'react'
import toast from 'react-hot-toast'
import {PinQuestionButton} from 'web/components/answers/pin-question-button'
import {Button} from 'web/components/buttons/button'
import {CompatibilityCategoryTag} from 'web/components/compatibility/category'
import {CommunityImportance} from 'web/components/compatibility/community-importance'
import {CompatibilitySort, CompatibilitySortWidget} from 'web/components/compatibility/sort-widget'
import {Col} from 'web/components/layout/col'
import {SCROLLABLE_MODAL_CLASS} from 'web/components/layout/modal'
import {Row} from 'web/components/layout/row'
import {ExpandingInput} from 'web/components/widgets/expanding-input'
import {Tooltip} from 'web/components/widgets/tooltip'
import {api} from 'web/lib/api'
import {hapticTick} from 'web/lib/haptics'
import {useT} from 'web/lib/locale'
import {track} from 'web/lib/service/analytics'
import {cn} from 'web/lib/util/cn'

export type CompatibilityAnswerSubmitType = Omit<
  rowFor<'compatibility_answers'>,
  'created_time' | 'id'
>

export const IMPORTANCE_CHOICES = {
  'Not Important': 0,
  'Somewhat Important': 1,
  Important: 2,
  'Very Important': 3,
} as const

type ImportanceColorsType = {
  [key: number]: string
}

export const IMPORTANCE_RADIO_COLORS: ImportanceColorsType = {
  0: `bg-success ring-success`,
  1: `bg-success ring-success`,
  2: `bg-success-soft ring-success`,
  3: `bg-success-soft ring-success`,
}

export const IMPORTANCE_DISPLAY_COLORS: ImportanceColorsType = {
  0: `bg-surface-sunken dark:bg-surface-inverse`,
  1: `bg-warning/20`,
  2: `bg-warning/50`,
  3: `bg-warning/80`,
}

export const submitCompatibilityAnswer = async (newAnswer: CompatibilityAnswerSubmitType) => {
  if (!newAnswer) return
  const input = omit(newAnswer, ['id', 'created_time']) as CompatibilityAnswerSubmitType

  try {
    await api('set-compatibility-answer', {
      questionId: input.question_id,
      multipleChoice: input.multiple_choice,
      prefChoices: input.pref_choices ?? [],
      importance: input.importance,
      explanation: input.explanation ?? null,
    })

    // Track only if upsert succeeds
    track('answer compatibility question', {
      ...newAnswer,
    })
  } catch (error) {
    console.error('Failed to set compatibility answer:', error)
    // Note: toast not localized here due to lack of hook; callers may handle UI feedback
    toast.error('Error submitting. Try again?')
  }
}

export const deleteCompatibilityAnswer = async (id: number, userId: string) => {
  if (!userId || !id) return
  try {
    await api('delete-compatibility-answer', {id})
    await track('delete compatibility question', {id})
  } catch (error) {
    console.error('Failed to delete prompt answer:', error)
    // Note: toast not localized here due to lack of hook; callers may handle UI feedback
    toast.error('Error deleting. Try again?')
  }
}

export function getEmptyAnswer(userId: string, questionId: number) {
  return {
    creator_id: userId,
    explanation: null,
    multiple_choice: -1,
    pref_choices: [],
    question_id: questionId,
    importance: -1,
  }
}

/**
 * Height rules for the panel that wraps this content, shared by the answer flow and the edit modal.
 *
 * `Modal` draws its close button in the strip *above* the panel (it pads that container by `pt-20`
 * and hangs the X off the panel's top edge), so the panel has to leave that strip alone or the only
 * way out of the dialog goes off-screen. Phones get the whole viewport minus exactly that 5rem —
 * bottom-aligned, so the strip is real space above it — and everything wider sizes to its content,
 * capped low enough that centering still leaves the button room. `!` because both fight
 * `MODAL_CLASS`'s own fixed `h-*` for the same property.
 */
export const ANSWER_MODAL_PANEL_CLASS =
  'h-[calc(100dvh-var(--hloss)-5rem)]! sm:h-auto! sm:max-h-[calc(95dvh-var(--hloss)-120px)]'

export function AnswerCompatibilityQuestionContent(props: {
  question: QuestionWithStats
  user: User
  index?: number
  total?: number
  answer?: CompatibilityAnswerSubmitType | null
  onSubmit: () => void
  onNext?: () => void
  isLastQuestion: boolean
  noSkip?: boolean
  sort?: CompatibilitySort
  setSort?: (sort: CompatibilitySort) => void
}) {
  const {question, user, onSubmit, isLastQuestion, onNext, noSkip, index, total, sort, setSort} =
    props
  const t = useT()
  const [answer, setAnswer] = useState<CompatibilityAnswerSubmitType>(
    (props.answer as CompatibilityAnswerSubmitType) ?? getEmptyAnswer(user.id, question.id),
  )

  const [loading, setLoading] = useState(false)
  const [skipLoading, setSkipLoading] = useState(false)

  if (
    question.answer_type !== 'compatibility_multiple_choice' ||
    !question.multiple_choice_options
  ) {
    return null
  }

  const optionOrder = sortBy(Object.entries(question.multiple_choice_options), 1).map(
    ([label]) => label,
  )

  const multipleChoiceValid = answer.multiple_choice != null && answer.multiple_choice !== -1

  const prefChoicesValid = answer.pref_choices && answer.pref_choices.length > 0

  const importanceValid = answer.importance !== null && answer.importance !== -1

  const missing = !multipleChoiceValid
    ? t('answers.missing.your_answer', 'Pick your answer')
    : !prefChoicesValid
      ? t('answers.missing.accept', "Pick what you'll accept")
      : !importanceValid
        ? t('answers.missing.importance', 'Set how much this matters')
        : null

  const shortenedPopularity = question.answer_count ? shortenNumber(question.answer_count) : null

  const hint = t(
    'answers.matrix.hint',
    'Pick where you stand, then tick every answer you could accept from them.',
  )
  return (
    // The parts are named for the move from one question to the next (`step-card-*` in globals.css,
    // `runStepTransition` in the dialog that walks through the questions): the bar and the row of
    // buttons stay where they are, the question and its answers leave to the left and the next ones
    // arrive from the right. The spacing is on each part (`mt-1`, `mt-4`) and not a gap of this
    // column, since the bar and the question are no longer in one group.
    <Col className="min-h-0 w-full">
      <Row className={'step-card-progress shrink-0 items-center gap-3'}>
        {isFinite(index!) && isFinite(total!) && (
          <Row className="min-w-0 flex-1 items-center gap-2">
            {/* A bare "1 / 39" reads as a chore with no end in sight; the filling bar turns the
                  same number into something that visibly moves every time you answer one. */}
            <div className="bg-surface-sunken h-1 min-w-0 flex-1 overflow-hidden rounded-full">
              <div
                className="bg-accent h-full rounded-full transition-[width] duration-(--duration-slow) ease-out"
                style={{width: `${(((index ?? 0) + 1) / (total || 1)) * 100}%`}}
              />
            </div>
            <span className="text-fg-subtle shrink-0 text-caption tabular-nums">
              {index! + 1} / {total}
            </span>
          </Row>
        )}
        {sort && setSort ? (
          <CompatibilitySortWidget
            className="shrink-0 text-small sm:flex"
            sort={sort}
            setSort={setSort}
            user={user}
            ignore={['your_important']}
          />
        ) : null}
      </Row>
      <Col className="step-card-content mt-1 min-h-0 w-full flex-1 gap-4">
        <Col className="gap-1 shrink-0">
          <Row className={'items-center gap-2'}>
            {/* The instructions were a line of prose under the question, read once and then in the way
              on every question after — and on a phone they cost two lines directly above the thing
              they describe. As an icon they sit with the rest of the prompt's metadata and stay
              available to anyone who wants them. */}
            <Tooltip text={hint}>
              <button
                type="button"
                aria-label={hint}
                className="text-fg-subtle hover:text-fg flex items-center transition-colors"
              >
                <InformationCircleIcon className="size-icon-sm" />
              </button>
            </Tooltip>
            {shortenedPopularity && (
              <Tooltip
                text={t(
                  'answers.content.people_answered',
                  '{count} people have answered this question',
                  {count: String(shortenedPopularity)},
                )}
              >
                <Row className="select-none items-center text-small guidance">
                  {shortenedPopularity}
                  <UserIcon className="size-icon-sm" />
                </Row>
              </Tooltip>
            )}
            <CommunityImportance percent={question.community_importance_percent} />
            {/* 16px to match the metadata icons it sits with, rather than the 20px a prompt row uses. */}
            <PinQuestionButton questionId={question.id} iconClassName="size-icon-sm" />
            {question.category && (
              <CompatibilityCategoryTag className="ml-auto" category={question.category} />
            )}
          </Row>
          <div
            data-testid="compatibility-question"
            className="font-heading text-fg mt-1 text-lead leading-snug sm:text-lead/7"
          >
            {question.question}
          </div>
        </Col>
        <Col
          className={cn(
            SCROLLABLE_MODAL_CLASS,
            'scrollbar-subtle w-full gap-4 flex-1 min-h-0 pr-2',
          )}
        >
          <AnswerMatrix
            options={optionOrder}
            choice={answer.multiple_choice}
            setChoice={(choice) => setAnswer({...answer, multiple_choice: choice})}
            prefChoices={answer.pref_choices ?? []}
            setPrefChoices={(choices) => setAnswer({...answer, pref_choices: choices})}
          />
          <ImportanceScale
            value={answer.importance ?? -1}
            setValue={(importance) => setAnswer({...answer, importance})}
          />
          <Col className="gap-2">
            <span className="text-fg-muted text-small">
              {t('answers.content.your_thoughts', 'Your thoughts (optional, but recommended)')}
            </span>
            {/* `!` because these fight the shared ExpandingInput's own utilities for the same
              properties, and same-specificity conflicts resolve by stylesheet order, not by the
              order they are written here. Its `border-line` is a cool grey (100/100/100 in dark)
              — the one cold edge in a warm palette — and the typed text was inheriting the modal's
              pure-white ink-1000. This puts the field on the same warm border and softer off-white
              the answer cells above it use. */}
            <ExpandingInput
              className={
                'text-fg placeholder:text-fg-subtle border-line! focus:border-accent! focus:ring-accent/25! w-full rounded-card! py-2.5 leading-relaxed! focus:ring-2!'
              }
              data-testid="compatibility-question-thoughts"
              rows={2}
              placeholder={t(
                'answers.content.thoughts_placeholder',
                'What made you answer that way?',
              )}
              value={answer.explanation ?? ''}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                setAnswer({...answer, explanation: e.target.value})
              }
            />
          </Col>
        </Col>
      </Col>
      <Row className="step-card-actions border-line mt-4 w-full shrink-0 items-center justify-between gap-3 border-t pt-3">
        {noSkip ? (
          <div />
        ) : (
          <button
            disabled={loading || skipLoading}
            onClick={() => {
              setSkipLoading(true)
              submitCompatibilityAnswer(getEmptyAnswer(user.id, question.id))
                .then(() => {
                  if (isLastQuestion) {
                    onSubmit()
                  } else if (onNext) {
                    onNext()
                  }
                })
                .finally(() => setSkipLoading(false))
            }}
            className={cn(
              'text-fg-subtle disabled:text-fg-subtle text-small hover:underline disabled:cursor-not-allowed',
              skipLoading && 'animate-pulse',
            )}
          >
            {t('answers.menu.skip', 'Skip')}
          </button>
        )}
        {/* The Next button was simply dead until all three parts were filled in, with nothing saying
            which one was missing. */}
        {missing && (
          <span className="text-fg-subtle ml-auto text-caption sm:text-small">{missing}</span>
        )}
        <Button
          className={cn('gap-2', !missing && 'ml-auto')}
          color="primary"
          disabled={
            !multipleChoiceValid || !prefChoicesValid || !importanceValid || loading || skipLoading
          }
          loading={loading}
          onClick={() => {
            setLoading(true)
            submitCompatibilityAnswer(answer)
              .then(() => {
                if (isLastQuestion) {
                  onSubmit()
                } else if (onNext) {
                  onNext()
                }
              })
              .finally(() => setLoading(false))
          }}
        >
          {isLastQuestion ? t('answers.finish', 'Finish') : t('answers.next', 'Next')}
          <ArrowRightIcon className="size-icon-sm" strokeWidth={2.5} />
        </Button>
      </Row>
    </Col>
  )
}

/**
 * The two halves of an answer, side by side: what you think on the left, what you would accept from
 * someone else on the right, one row per option so the two are directly comparable at a glance.
 *
 * Both columns live in a *single* grid, with every cell placed explicitly (`gridRow`, `col-start`),
 * rather than two column-shaped lists next to each other. That is what guarantees "Neutral" on the
 * left sits exactly opposite "Neutral" on the right even when a long label wraps onto two lines —
 * the grid row is shared, so it is as tall as the taller of the two cells.
 *
 * Colors come from the theme ramps, not from raw Tailwind palettes, because two of those lie in
 * this app: `ink-200` is *black* in dark mode (a border drawn in it vanishes), and `teal-*` is
 * remapped to the greyscale `--color-teal-*` ramp, so a "teal" accent renders grey and `text-teal-900`
 * lands as near-black on a near-black cell. `primary` (amber, "you") and `green` (sage, "them") both
 * invert with the theme, so one class works in light and dark.
 *
 * The e2e page object asserts the two column testids are visible, so they sit on the headers, which
 * are real boxes; the option cells keep their own per-index testids and their label text.
 */
export const AnswerMatrix = (props: {
  options: string[]
  choice: number
  setChoice: (value: number) => void
  prefChoices: number[]
  setPrefChoices: (value: number[]) => void
}) => {
  const {options, choice, setChoice, prefChoices, setPrefChoices} = props
  const t = useT()
  // The cells are laid out by the grid, not nested under their column, so screen readers get the
  // "mine" / "theirs" context from the header they point at rather than from the DOM structure.
  const columnId = useId()
  const mineHeaderId = `${columnId}-mine`
  const acceptHeaderId = `${columnId}-accept`
  const allAccepted = options.length > 0 && options.every((_, i) => prefChoices.includes(i))
  const acceptHint = t(
    'answers.matrix.accept_hint',
    "The answers you'd be happy for the other person to give. You two are compatible on this question when their answer is one of these.",
  )

  const headerClass = 'items-center gap-1.5 row-start-1 min-w-0 self-end pb-2'
  const labelClass =
    'font-dm-sans text-caption uppercase tracking-[0.14em] sm:text-caption truncate'
  const cellClass =
    'group flex min-w-0 items-center gap-2.5 rounded-card border px-2.5 py-2.5 text-left text-small outline-hidden transition-all duration-(--duration-fast) focus-visible:ring-2 sm:text-small'
  // Shape is what says single-choice vs multi-choice before any color does: a round radio on the
  // left, a hard-cornered checkbox on the right, both with a 2px edge so the empty state is clearly
  // a control waiting to be ticked rather than a faint outline.
  const markerClass =
    'flex size-icon-sm shrink-0 items-center justify-center border-2 transition-all'

  return (
    <div className="border-line bg-page rounded-card border p-2 sm:p-3">
      <div className="grid grid-cols-2 items-stretch gap-x-2 gap-y-2 sm:gap-x-3">
        <Row
          id={mineHeaderId}
          data-testid="compatibility-question-your-answer"
          className={cn('border-accent/40 col-start-1 border-b', headerClass)}
        >
          <UserIcon className="text-accent-fg size-icon-xs shrink-0" />
          <span className={cn('text-accent-fg', labelClass)}>
            {t('answers.preferred.your_answer', 'Your answer')}
          </span>
        </Row>
        <Row
          id={acceptHeaderId}
          data-testid="compatibility-answers-you-accept"
          className={cn('col-start-2 border-b border-success/40', headerClass)}
        >
          <UserGroupIcon className="size-icon-xs shrink-0 text-success-fg" />
          <span className={cn('text-success-fg', labelClass)}>
            {t('answers.matrix.you_accept', 'Accept from them')}
          </span>
          {/* "You'll accept" read as a second question about yourself. The label now names the
              other person, and the icon spells out what the ticks do to the score — the same
              treatment as the hint at the top of the dialog. */}
          <Tooltip text={acceptHint}>
            <button
              type="button"
              aria-label={acceptHint}
              className="text-fg-subtle hover:text-fg flex shrink-0 items-center transition-colors"
            >
              <InformationCircleIcon className="size-icon-xs" />
            </button>
          </Tooltip>
          <button
            type="button"
            onClick={() => setPrefChoices(allAccepted ? [] : options.map((_, i) => i))}
            className="text-fg-subtle hover:text-fg ml-auto shrink-0 pl-1 text-caption uppercase tracking-wider underline-offset-2 hover:underline sm:text-caption"
          >
            {allAccepted ? t('answers.matrix.none', 'None') : t('answers.matrix.all', 'All')}
          </button>
        </Row>

        {options.map((label, i) => {
          const isMine = choice === i
          const isAccepted = prefChoices.includes(i)
          return (
            <Fragment key={label}>
              <button
                type="button"
                aria-pressed={isMine}
                aria-describedby={mineHeaderId}
                data-testid={`compatibility-your-answer-${i}`}
                style={{gridRow: i + 2}}
                onClick={() => setChoice(i)}
                className={cn(
                  'ring-focus col-start-1',
                  isMine
                    ? 'border-accent bg-accent-soft text-accent-fg font-medium'
                    : 'border-line bg-surface text-fg-muted hover:border-accent hover:text-fg',
                  cellClass,
                )}
              >
                <span
                  className={cn(
                    'rounded-full',
                    isMine
                      ? 'border-accent bg-accent ring-accent/30 ring-4'
                      : 'border-line group-hover:border-accent',
                    markerClass,
                  )}
                >
                  {isMine && <span className="bg-surface size-2 rounded-full" />}
                </span>
                <span className="min-w-0 wrap-break-word">{label}</span>
              </button>
              <button
                type="button"
                aria-pressed={isAccepted}
                aria-describedby={acceptHeaderId}
                data-testid={`compatibility-answers-you-accept-${i}`}
                style={{gridRow: i + 2}}
                onClick={() =>
                  setPrefChoices(
                    isAccepted ? prefChoices.filter((v) => v !== i) : [...prefChoices, i],
                  )
                }
                className={cn(
                  'col-start-2 ring-success',
                  isAccepted
                    ? 'bg-success-soft font-medium text-success-fg border-success'
                    : 'border-line bg-surface text-fg-muted hover:text-fg hover:border-success/60',
                  // Faint tie-back to the row you picked for yourself, so the "do I accept my own
                  // answer?" question reads straight across instead of by counting rows.
                  isMine && !isAccepted && 'border-accent/40 border-dashed',
                  cellClass,
                )}
              >
                <span
                  className={cn(
                    'rounded-detail',
                    isAccepted
                      ? 'border-success bg-success text-fg-inverse'
                      : 'border-line group-hover:border-success',
                    markerClass,
                  )}
                >
                  {isAccepted && <CheckIcon className="size-icon-xs" strokeWidth={3.5} />}
                </span>
                <span className="min-w-0 wrap-break-word">{label}</span>
              </button>
            </Fragment>
          )
        })}
      </div>
    </div>
  )
}

/**
 * How much the question matters, as a rising meter rather than four identical dots.
 *
 * The dots it replaces were drawn from `teal-700..950`, which in this app's config is the greyscale
 * `--color-teal-*` ramp — four grey circles that neither read as a scale nor said which end was which
 * until you found the labels on either side. Height plus an amber ramp says "more" without reading
 * anything, and the selected level is named in the chip.
 */
export const ImportanceScale = (props: {value: number; setValue: (value: number) => void}) => {
  const {value, setValue} = props
  const t = useT()
  // Hovering fills the scale up to the level under the cursor, the way a star rating does, so you
  // can see what a click is about to mean before committing to it.
  const [hovered, setHovered] = useState(-1)
  const shown = hovered >= 0 ? hovered : value
  const previewing = hovered >= 0 && hovered !== value
  const levels = Object.entries(IMPORTANCE_CHOICES) as [keyof typeof IMPORTANCE_CHOICES, number][]
  const heights = ['h-6', 'h-8', 'h-10', 'h-12']
  const fills = [
    'bg-accent/25 border-accent/40',
    'bg-accent/45 border-accent/60',
    'bg-accent/70 border-accent/80',
    'bg-accent border-accent',
  ]
  const current = levels.find(([, v]) => v === shown)

  return (
    <Col className="gap-2">
      {/* The chip is taller than the label (about 22.5px against 20px), so the row reserves its height
          up front — otherwise everything below shifts down when a level is first picked or hovered. */}
      <Row className="min-h-6 items-center gap-2">
        <span className="text-fg-subtle text-small">
          {t('answers.content.importance', 'Importance')}
        </span>
        {current && (
          <span
            className={cn(
              'bg-accent-soft text-fg rounded-full px-2 py-0.5 text-caption font-medium transition-opacity',
              previewing && 'opacity-60',
            )}
          >
            {t(`answers.importance.${current[1]}`, current[0])}
          </span>
        )}
      </Row>
      <Row className="items-end gap-1.5" onMouseLeave={() => setHovered(-1)}>
        {levels.map(([label, v], i) => {
          const filled = shown >= 0 && shown >= v
          return (
            <button
              key={v}
              type="button"
              aria-label={t(`answers.importance.${v}`, label)}
              aria-pressed={value === v}
              data-testid={`compatibility-question-importance-${v}`}
              // Clicking the level you are on clears it, as the dots did. A tick under the finger in
              // the native apps, as on a slider: the four bars are one scale.
              onClick={() => {
                hapticTick()
                setValue(value === v ? -1 : v)
              }}
              onMouseEnter={() => setHovered(v)}
              onFocus={() => setHovered(v)}
              onBlur={() => setHovered(-1)}
              className={cn(
                'ring-focus flex-1 rounded-field border outline-hidden transition-all duration-(--duration-fast) focus-visible:ring-2',
                heights[i],
                filled ? cn(fills[i], previewing && 'opacity-70') : 'border-line bg-surface',
              )}
            />
          )
        })}
      </Row>
      <Row className="text-fg-subtle justify-between text-caption">
        <span>{t(`answers.importance.0`, 'Not Important')}</span>
        <span>{t(`answers.importance.3`, 'Very Important')}</span>
      </Row>
    </Col>
  )
}

//Exported types for test files to use when referencing the keys of the choices objects
export type ImportanceTuple = {
  [K in keyof typeof IMPORTANCE_CHOICES]: [K, (typeof IMPORTANCE_CHOICES)[K]]
}[keyof typeof IMPORTANCE_CHOICES]
