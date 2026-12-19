import {PencilIcon, TrashIcon} from '@heroicons/react/24/outline'
import {UserIcon} from '@heroicons/react/24/solid'
import {QuestionWithStats} from 'common/api/types'
import {debug} from 'common/logger'
import {presentCompatibilityCategories} from 'common/profiles/compatibility-categories'
import {
  getAnswerCompatibility,
  getScoredAnswerCompatibility,
} from 'common/profiles/compatibility-score'
import {Profile} from 'common/profiles/profile'
import {Row as rowFor} from 'common/supabase/utils'
import {User} from 'common/user'
import {shortenNumber} from 'common/util/format'
import {keyBy, some, sortBy} from 'lodash'
import {PinIcon} from 'lucide-react'
import {RefObject, useCallback, useEffect, useMemo, useRef, useState} from 'react'
import toast from 'react-hot-toast'
import {AddCompatibilityQuestionButton} from 'web/components/answers/add-compatibility-question-button'
import {buttonClass} from 'web/components/buttons/button'
import DropdownMenu from 'web/components/comments/dropdown-menu'
import {
  CompatibilityCategoryFilter,
  CompatibilityCategoryTag,
  matchesCategory,
} from 'web/components/compatibility/category'
import {CommunityImportance} from 'web/components/compatibility/community-importance'
import {
  compareBySort,
  CompatibilitySort,
  CompatibilitySortWidget,
  isMatchingSearch,
} from 'web/components/compatibility/sort-widget'
import {Col} from 'web/components/layout/col'
import {Modal, MODAL_CLASS, SCROLLABLE_MODAL_CLASS} from 'web/components/layout/modal'
import {Row} from 'web/components/layout/row'
import {Input} from 'web/components/widgets/input'
import {Linkify} from 'web/components/widgets/linkify'
import {Pagination} from 'web/components/widgets/pagination'
import {Tooltip} from 'web/components/widgets/tooltip'
import {shortenName} from 'web/components/widgets/user-link'
import {useLongPressReveal} from 'web/hooks/use-long-press-reveal'
import {usePersistentInMemoryState} from 'web/hooks/use-persistent-in-memory-state'
import {usePinnedQuestionIds} from 'web/hooks/use-pinned-question-ids'
import {useProfile} from 'web/hooks/use-profile'
import {useCompatibleProfiles} from 'web/hooks/use-profiles'
import {useCompatibilityQuestionGroups, useUserCompatibilityAnswers} from 'web/hooks/use-questions'
import {useUser} from 'web/hooks/use-user'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

import {CompatibilityScoreBar} from '../widgets/compatible-badge'
import {
  AnswerCompatibilityQuestionButton,
  CompatibilityPageButton,
} from './answer-compatibility-question-button'
import {
  ANSWER_MODAL_PANEL_CLASS,
  AnswerCompatibilityQuestionContent,
  CompatibilityAnswerSubmitType,
  deleteCompatibilityAnswer,
  getEmptyAnswer,
  IMPORTANCE_CHOICES,
  submitCompatibilityAnswer,
} from './answer-compatibility-question-content'
import {AnswerComparison, sentenceCase} from './compatibility-question-preferred-list'
import {PinQuestionButton} from './pin-question-button'

const NUM_QUESTIONS_TO_SHOW = 8
const NUM_PINNED_QUESTIONS_TO_SHOW = 4

// Matches the `scroll-mt-24` on the paginated lists (6rem), which is what keeps a scrolled-to first prompt
// clear of the sticky header.
const LIST_SCROLL_OFFSET = 96

/**
 * Changing page is a request for new content to read, and reading starts at the first prompt — so put the
 * top of that list back in view instead of leaving the reader parked at the tail of the new page. The
 * paginator itself is not lost: it sits where they left it, one scroll down past the prompts they came for.
 *
 * Only scrolls when the top has actually drifted out of reach (short list, or the reader is already up
 * there) — a jump that changes nothing reads as a glitch.
 */
const scrollListIntoView = (ref: RefObject<HTMLDivElement | null>) => {
  const el = ref.current
  if (!el) return
  if (el.getBoundingClientRect().top >= LIST_SCROLL_OFFSET) return
  el.scrollIntoView({block: 'start', behavior: 'smooth'})
}

/**
 * Reciprocity: you read someone's answer to a prompt once you've answered it yourself, and until then the
 * row shows the question and a way to answer it instead. Front-end only — the answer is already in the
 * payload; this is a nudge, not a privacy boundary. A skipped answer counts as unanswered, the same way
 * scoring and `showCreateAnswer` already treat it. Only applies when the comparison is against the reader:
 * `fromProfilePage` compares two other people, and there is nobody to nudge there.
 */
const isPromptHiddenUntilYouAnswer = (
  comparedAnswer: rowFor<'compatibility_answers'> | undefined,
  opts: {
    isCurrentUser: boolean
    fromProfilePage?: Profile
    currentUser: User | null | undefined
  },
) =>
  !opts.isCurrentUser &&
  !opts.fromProfilePage &&
  !!opts.currentUser &&
  (!comparedAnswer || comparedAnswer.importance === -1)

export function CompatibilityQuestionsDisplay(props: {
  isCurrentUser: boolean
  user: User
  profile: Profile
  fromSignup?: boolean
  fromProfilePage?: Profile
  showCommunityInfo?: boolean
}) {
  const {isCurrentUser, user, fromSignup, fromProfilePage, profile, showCommunityInfo} = props

  const t = useT()

  const currentUser = useUser()
  const compatibleProfiles = useCompatibleProfiles(currentUser?.id)
  const compatibilityScore = compatibleProfiles?.profileCompatibilityScores?.[profile.user_id]
  // A row written before the overall score existed carries shared answers but no `prompt`: its
  // `score` *is* the prompt score, so show that until the admin rebuild fills the column in. A row
  // with no shared answers has no prompt score to show at all.
  const promptScore =
    compatibilityScore?.prompt ??
    (compatibilityScore?.sharedAnswers
      ? {
          score: compatibilityScore.score,
          low: compatibilityScore.low,
          high: compatibilityScore.high,
        }
      : undefined)

  const {pinnedQuestionIds, refreshPinnedQuestionIds} = usePinnedQuestionIds()

  const {
    answers,
    // skippedQuestions,
    answeredQuestions,
    otherQuestions,
    compatibilityQuestions,
    refreshCompatibilityAnswers,
    refreshCompatibilityQuestions,
  } = useCompatibilityQuestionGroups(user.id)

  const refreshCompatibilityAll = useCallback(() => {
    refreshCompatibilityAnswers()
    refreshCompatibilityQuestions()
    refreshPinnedQuestionIds()
  }, [refreshCompatibilityAnswers, refreshCompatibilityQuestions, refreshPinnedQuestionIds])

  const [sort, setSort] = usePersistentInMemoryState<CompatibilitySort>(
    isCurrentUser ? 'your_important' : 'their_important',
    `compatibility-sort-${user.id}`,
  )
  const [searchTerm, setSearchTerm] = useState('')
  const [category, setCategory] = useState<string | null>(null)

  const comparedUserId = fromProfilePage?.user_id ?? currentUser?.id
  const {
    compatibilityAnswers: comparedAnswers,
    refreshCompatibilityAnswers: refreshComparedAnswers,
  } = useUserCompatibilityAnswers(comparedUserId)

  // One lookup built once for the whole list. Each row used to fetch its own compared answer, which
  // meant one request per rendered prompt on every profile visit.
  const questionIdToComparedAnswer = useMemo(
    () => keyBy(comparedAnswers, 'question_id'),
    [comparedAnswers],
  )

  const sortedAndFilteredAnswers = useMemo(() => {
    debug('Refreshing sortedAndFilteredAnswers')
    return sortBy(
      answers.filter((a) => {
        // if (a.question_id < 10) console.log({a, sort})
        const question = compatibilityQuestions.find((q) => q.id === a.question_id)
        const comparedAnswer = questionIdToComparedAnswer[a.question_id]
        // The category itself is not shown on a profile, but filtering by it is the fastest way to
        // read one: "what does this person think about money" over a hundred answered prompts.
        if (!matchesCategory(question, category)) return false
        // A covered answer must not be findable by its own text either, so a locked prompt is searched
        // by its question alone. That holds for its note too: the row only says that one exists.
        const isHidden = isPromptHiddenUntilYouAnswer(comparedAnswer, {
          isCurrentUser,
          fromProfilePage,
          currentUser,
        })
        if (
          question &&
          !isMatchingSearch({...question, answer: isHidden ? undefined : a}, searchTerm)
        )
          return false
        if (sort === 'disagree') {
          // Answered and not skipped.
          if (!comparedAnswer || comparedAnswer.importance < 0) return false
          return !getAnswerCompatibility(a, comparedAnswer)
        }
        if (sort === 'your_unanswered') {
          // Not answered or skipped.
          return !comparedAnswer || comparedAnswer.importance === -1
        }
        return true
      }),
      (a) => {
        const comparedAnswer = questionIdToComparedAnswer[a.question_id]
        if (sort === 'your_important') {
          return compareBySort(comparedAnswer, undefined, sort)
        } else if (sort === 'disagree') {
          return comparedAnswer ? getScoredAnswerCompatibility(a, comparedAnswer) : Infinity
        } else if (sort === 'your_unanswered') {
          // Not answered first, then skipped, then answered.
          return comparedAnswer ? (comparedAnswer.importance >= 0 ? 2 : 1) : 0
        }
        const question = compatibilityQuestions.find((q) => q.id === a.question_id)
        return compareBySort({...a, ...question}, undefined, sort)
      },
      // Break ties with their answer importance.
      (a) => -a.importance,
      // Then by whether they wrote an explanation.
      (a) => (a.explanation ? 0 : 1),
    )
  }, [
    answers,
    category,
    compatibilityQuestions,
    currentUser,
    fromProfilePage,
    isCurrentUser,
    questionIdToComparedAnswer,
    searchTerm,
    sort,
  ])

  // Whether the reciprocity rule needs stating at all: over the full set, not the page or the search
  // results, so the line above the list does not come and go while the reader searches or pages.
  const hasHiddenAnswers = useMemo(
    () =>
      some(answers, (a) =>
        isPromptHiddenUntilYouAnswer(questionIdToComparedAnswer[a.question_id], {
          isCurrentUser,
          fromProfilePage,
          currentUser,
        }),
      ),
    [answers, currentUser, fromProfilePage, isCurrentUser, questionIdToComparedAnswer],
  )

  // Only the prompts this member has actually answered can appear in the list, so offering a domain
  // they have nothing in would be a filter that empties the page.
  const categories = useMemo(
    () =>
      presentCompatibilityCategories(
        answers
          .map((a) => compatibilityQuestions.find((q) => q.id === a.question_id))
          .filter((q): q is QuestionWithStats => !!q),
      ),
    [answers, compatibilityQuestions],
  )

  // Each list scrolls to its own top, not to a shared one — paging the pinned list must not yank the
  // reader down to the main list, or vice versa.
  const listRef = useRef<HTMLDivElement>(null)
  const pinnedListRef = useRef<HTMLDivElement>(null)

  const [page, setPage] = useState(0)
  const goToPage = (p: number) => {
    setPage(p)
    scrollListIntoView(listRef)
  }
  const currentSlice = page * NUM_QUESTIONS_TO_SHOW
  const shownAnswers = sortedAndFilteredAnswers.slice(
    currentSlice,
    currentSlice + NUM_QUESTIONS_TO_SHOW,
  )

  const pinnedAnswers = useMemo(() => {
    if (!pinnedQuestionIds?.length) return []
    const pinned = answers.filter((a) => pinnedQuestionIds.includes(a.question_id))
    const idToIndex = new Map(pinnedQuestionIds.map((id, i) => [id, i] as const))
    return sortBy(pinned, (a) => idToIndex.get(a.question_id) ?? Infinity)
  }, [answers, pinnedQuestionIds])

  const [pinnedPage, setPinnedPage] = useState(0)
  const goToPinnedPage = (p: number) => {
    setPinnedPage(p)
    scrollListIntoView(pinnedListRef)
  }
  const pinnedCurrentSlice = pinnedPage * NUM_PINNED_QUESTIONS_TO_SHOW
  const shownPinnedAnswers = pinnedAnswers.slice(
    pinnedCurrentSlice,
    pinnedCurrentSlice + NUM_PINNED_QUESTIONS_TO_SHOW,
  )

  useEffect(() => {
    setPinnedPage(0)
  }, [user.id])

  useEffect(() => {
    setPage(0)
  }, [category])

  if (!isCurrentUser && !answeredQuestions.length) return null

  return (
    <Col className="gap-4">
      {pinnedAnswers.length > 0 && (
        <Col className="gap-3">
          <PinIcon />
          <Col ref={pinnedListRef} className="scroll-mt-24">
            {shownPinnedAnswers.map((answer) => (
              <CompatibilityAnswerBlock
                key={`pinned-${answer.question_id}`}
                answer={answer}
                comparedAnswer={questionIdToComparedAnswer[answer.question_id]}
                refreshComparedAnswers={refreshComparedAnswers}
                yourQuestions={answeredQuestions}
                user={user}
                isCurrentUser={isCurrentUser}
                refreshCompatibilityAll={refreshCompatibilityAll}
                profile={profile}
                fromProfilePage={fromProfilePage}
                showCommunityInfo={showCommunityInfo}
              />
            ))}
          </Col>
          {NUM_PINNED_QUESTIONS_TO_SHOW < pinnedAnswers.length && (
            <Pagination
              page={pinnedPage}
              pageSize={NUM_PINNED_QUESTIONS_TO_SHOW}
              totalItems={pinnedAnswers.length}
              setPage={goToPinnedPage}
            />
          )}
          <div className="border-line border-b" />
        </Col>
      )}
      {/* The prompt-only number first and full width — it is what this section produces, and it was
          previously a badge squeezed between the search box and the sort control. Captioned and
          compact, because it is no longer *the* score: the overall, which folds the profile in,
          heads the rail with the large figure, and this is one of its rows. Not a button: the
          breakdown opens from the rail, and a second door to it here only cluttered the tooltip. */}
      {compatibilityScore && promptScore && (
        <CompatibilityScoreBar
          compatibility={{...compatibilityScore, ...promptScore}}
          label={t('compatibility.prompts_label', 'Prompt compatibility')}
          kind="prompt"
          compact
        />
      )}
      <Row className="flex-wrap items-center justify-between gap-x-6 gap-y-3">
        {answeredQuestions.length > 0 && (
          <>
            <div className="relative min-w-45 flex-1 sm:max-w-85">
              {/*<input*/}
              {/*  type="text"*/}
              {/*  placeholder={t('answers.search_placeholder', 'Search prompts...')}*/}
              {/*  value={searchTerm}*/}
              {/*  onChange={(e) => {*/}
              {/*    setSearchTerm(e.target.value)*/}
              {/*    setPage(0)*/}
              {/*  }}*/}
              {/*  className="h-8 pl-7 pr-2 text-sm border border-ink-300 rounded-xl bg-canvas-50 focus:outline-hidden focus:ring-1 focus:ring-primary-500 w-48 transition-all"*/}
              {/*/>*/}
              <Input
                value={searchTerm}
                placeholder={t('answers.search_placeholder', 'Search prompts...')}
                // The standard search pill. It was restyled here as an underline with no box, the
                // one search field in the app that did not look like a search field.
                className={'w-full'}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                  setSearchTerm(e.target.value)
                }}
                searchIcon
              />
            </div>
            <Row className="min-w-0 flex-wrap items-center gap-2">
              {/* `toolbar`: beside a search field the row is the 48px step, as on the people search. */}
              <CompatibilityCategoryFilter
                size="toolbar"
                category={category}
                setCategory={setCategory}
                categories={categories}
              />
              <CompatibilitySortWidget
                size="toolbar"
                sort={sort}
                setSort={setSort}
                user={user}
                profile={profile}
              />
            </Row>
          </>
        )}
      </Row>
      {answeredQuestions.length == 0 ? (
        <span className="text-fg-muted text-small">
          {isCurrentUser
            ? t(
                'answers.display.none_answered_you',
                "You haven't answered any compatibility prompts yet.",
              )
            : t(
                'answers.display.none_answered_user',
                "{name} hasn't answered any compatibility prompts yet.",
                {name: user.name},
              )}{' '}
          {isCurrentUser && (
            <>
              {t(
                'answers.display.add_some',
                "Add some to better see who you'd be most compatible with.",
              )}
            </>
          )}
        </span>
      ) : (
        <>
          {/* The reciprocity rule, said once for the whole list. Each hidden row used to repeat it,
              with a "Hidden" label and its own sentence, so on a member who answered many prompts
              the reader has not, the same three lines drowned the answers they could read. Only
              when something is actually hidden, so the line never explains a rule that is not in
              play: `isPromptHiddenUntilYouAnswer` already rules out your own profile, a signed-out
              reader and the comparison of two other people. */}
          {hasHiddenAnswers && (
            <p className="text-small text-fg-muted">
              {t(
                'answers.display.reciprocity_rule',
                "You see {name}'s answer to a prompt once you have answered it yourself.",
                {name: shortenName(user.name)},
              )}
            </p>
          )}
          <Col ref={listRef} className="scroll-mt-24">
            {shownAnswers.map((answer) => {
              return (
                <CompatibilityAnswerBlock
                  key={answer.question_id}
                  answer={answer}
                  comparedAnswer={questionIdToComparedAnswer[answer.question_id]}
                  refreshComparedAnswers={refreshComparedAnswers}
                  yourQuestions={answeredQuestions}
                  user={user}
                  isCurrentUser={isCurrentUser}
                  refreshCompatibilityAll={refreshCompatibilityAll}
                  profile={profile}
                  fromProfilePage={fromProfilePage}
                  showCommunityInfo={showCommunityInfo}
                />
              )
            })}
          </Col>
          {shownAnswers.length === 0 && (
            <Col className="items-center py-8 text-center">
              <div className="text-fg-muted mb-2">
                {t('answers.display.no_results', 'No prompts match your search')}
              </div>
              <div className="text-small text-fg-subtle">
                {t('answers.display.try_different', 'Try adjusting your search or filters')}
              </div>
            </Col>
          )}
        </>
      )}
      {NUM_QUESTIONS_TO_SHOW < answers.length && (
        <Pagination
          page={page}
          pageSize={NUM_QUESTIONS_TO_SHOW}
          totalItems={sortedAndFilteredAnswers.length}
          setPage={goToPage}
        />
      )}
      {isCurrentUser && !fromProfilePage && (
        <span className="custom-link">
          {otherQuestions.length < 1 ? (
            <span className="text-fg-muted text-small">
              {t(
                'answers.display.already_answered_all',
                "You've answered every compatibility prompt. You can also ",
              )}
            </span>
          ) : (
            <span className="text-fg-muted text-small">
              {t('answers.display.answer_more', 'You can also ')}
            </span>
          )}
          <AddCompatibilityQuestionButton refreshCompatibilityAll={refreshCompatibilityAll} />
          <span className="text-fg-muted text-small">.</span>
        </span>
      )}
      {isCurrentUser && (
        // Left-aligned like the text above, and wrapping as whole buttons: side by side at 390px each
        // label broke onto two lines inside its pill.
        <Row className={'w-full flex-wrap gap-3'}>
          {(fromSignup || (otherQuestions.length >= 1 && !fromProfilePage)) && (
            <AnswerCompatibilityQuestionButton
              user={user}
              otherQuestions={otherQuestions}
              refreshCompatibilityAll={refreshCompatibilityAll}
              fromSignup={fromSignup}
            />
          )}
          <CompatibilityPageButton />
        </Row>
      )}
      {/*{skippedQuestions.length > 0 && isCurrentUser && (*/}
      {/*  <Row className="w-full justify-end">*/}
      {/*    <AnswerSkippedCompatibilityQuestionsButton*/}
      {/*      user={user}*/}
      {/*      skippedQuestions={skippedQuestions}*/}
      {/*      refreshCompatibilityAll={refreshCompatibilityAll}*/}
      {/*    />*/}
      {/*  </Row>*/}
      {/*)}*/}
    </Col>
  )
}

export function CompatibilityAnswerBlock(props: {
  answer?: rowFor<'compatibility_answers'>
  // The compared profile's answer to this same question, resolved by the list that owns the whole set
  // of them — never fetched here, one row at a time.
  comparedAnswer?: rowFor<'compatibility_answers'>
  refreshComparedAnswers?: () => void
  yourQuestions: QuestionWithStats[]
  question?: QuestionWithStats
  user: User
  isCurrentUser: boolean
  profile?: Profile
  refreshCompatibilityAll: () => void
  fromProfilePage?: Profile
  showCommunityInfo?: boolean
  // Off by default: a profile shows what this person answered, and the domain a prompt was filed
  // under is house metadata that says nothing about them. `/compatibility` is the one place where
  // the reader is working over the whole question set, so it is the one place it earns its space.
  showCategory?: boolean
  className?: string
}) {
  const {
    answer,
    comparedAnswer,
    refreshComparedAnswers,
    yourQuestions,
    user,
    profile,
    isCurrentUser,
    refreshCompatibilityAll,
    fromProfilePage,
    showCategory,
    className,
  } = props

  const showCommunityInfo = props.showCommunityInfo === undefined ? true : props.showCommunityInfo

  const question = props.question || yourQuestions.find((q) => q.id === answer?.question_id)
  const [editOpen, setEditOpen] = useState<boolean>(false)
  const currentUser = useUser()
  const currentProfile = useProfile()
  const t = useT()

  const [newAnswer, setNewAnswer] = useState<CompatibilityAnswerSubmitType | undefined>(
    props.answer,
  )

  useEffect(() => {
    setNewAnswer(props.answer)
  }, [props.answer])

  // Touch has no hover to uncover the pin with, so a press and hold on the prompt does it instead.
  const {
    containerRef: rowRef,
    revealed: showPin,
    handlers: longPressHandlers,
  } = useLongPressReveal<HTMLDivElement>()

  const comparedProfile = isCurrentUser
    ? null
    : fromProfilePage
      ? fromProfilePage
      : {...currentProfile, user: currentUser}

  if (!question || !question.multiple_choice_options || (answer && answer?.multiple_choice == null))
    return null

  const answerText = answer
    ? getStringKeyFromNumValue(
        answer.multiple_choice,
        question.multiple_choice_options as Record<string, number>,
      )
    : null
  const preferredAnswersText = answer
    ? answer.pref_choices.map((choice) =>
        getStringKeyFromNumValue(
          choice,
          question.multiple_choice_options as Record<string, number>,
        ),
      )
    : []
  const distinctPreferredAnswersText = preferredAnswersText.filter((text) => text !== answerText)
  const preferredDoesNotIncludeAnswerText = answerText && !preferredAnswersText.includes(answerText)

  const isAnswered = answer && answer.multiple_choice > -1
  const isSkipped = answer && answer.importance == -1

  const isHiddenUntilYouAnswer = isPromptHiddenUntilYouAnswer(comparedAnswer, {
    isCurrentUser,
    fromProfilePage,
    currentUser,
  })

  const shortenedPopularity = question.answer_count ? shortenNumber(question.answer_count) : null

  return (
    <Col
      ref={rowRef}
      data-testid="profile-compatibility-section"
      {...longPressHandlers}
      className={cn(
        // No card. A prompt is question → answer → alternatives, which is structurally the same object
        // as a Details row, so it gets the same treatment: a rule, not a box.
        'group border-line grow gap-2 whitespace-pre-line border-b py-6 leading-relaxed',
        // Stops the hold from turning into a text selection / iOS callout — but only where there is
        // no hover, so a pointer user can still select and copy the question and answer.
        '[@media(hover:none)]:select-none [@media(hover:none)]:[-webkit-touch-callout:none]',
        className,
      )}
    >
      {showCategory && question.category && (
        <CompatibilityCategoryTag category={question.category} />
      )}
      <Row className="items-baseline justify-between gap-4">
        {/* Body sans, not the serif. The serif marks text a person wrote — the tagline, the bio, the
            explanation below — and this question is platform boilerplate that reads identically on
            every profile. At 19px Newsreader it also outweighed the answer, which is the part anyone
            is actually here to read. It is the label of this row; the answer is the value. */}
        <h3
          // `font-figtree` is the body face: globals.css sets every h1–h6 to Newsreader at weight 700,
          // so a heading element opts out of the serif explicitly or it does not opt out at all.
          // `m-0` for the same reason: those rules also give every heading a 1.5rem top margin, which
          // stacked on the block's own top padding and left twice the space below each rule as above.
          className="font-figtree text-fg-muted text-body m-0 min-w-0 font-normal leading-snug"
          data-testid="profile-compatibility-question"
        >
          {question.question}
        </h3>
        <Row
          className="shrink-0 items-center gap-2 font-normal"
          data-testid="profile-compatibility-importance"
        >
          {comparedProfile && isAnswered && (
            <div className="hidden sm:block">
              <CompatibilityDisplay
                question={question}
                profile1={profile}
                answer1={answer}
                answer2={comparedAnswer}
                refreshAnswer2={refreshComparedAnswers}
                profile2={comparedProfile as Profile}
                currentUserIsComparedProfile={!fromProfilePage}
                currentUser={currentUser}
                isHiddenUntilYouAnswer={isHiddenUntilYouAnswer}
              />
            </div>
          )}
          {/* Pinning is a rare action that was occupying permanent space in every row. It appears on
              hover where there is a pointer and on a press and hold where there is not. Focus reveals
              it too, so it stays keyboard-reachable. While hidden it is also unclickable on touch —
              an invisible button there is just a trap next to the question. */}
          {isCurrentUser && isAnswered && (
            <ImportanceButton
              className="hidden sm:inline-flex"
              importance={answer.importance}
              onClick={() => setEditOpen(true)}
            />
          )}
          {/* After the badges on both profiles, so it is in one place: it used to sit left of the
              importance badge on your own profile and right of the badges on someone else's. */}
          {!!currentUser && (
            <PinQuestionButton
              questionId={question.id}
              className={cn(
                'transition-opacity',
                showPin
                  ? 'opacity-100'
                  : [
                      'opacity-0 [@media(hover:none)]:pointer-events-none',
                      'focus-visible:opacity-100 group-focus-within:opacity-100 group-hover:opacity-100',
                    ],
              )}
            />
          )}
          {isCurrentUser && isAnswered && (
            <>
              <DropdownMenu
                items={[
                  {
                    name: t('answers.menu.edit', 'Edit'),
                    icon: <PencilIcon className="size-icon" />,
                    onClick: () => setEditOpen(true),
                  },
                  {
                    name: t('answers.menu.delete', 'Delete'),
                    icon: <TrashIcon className="size-icon" />,
                    onClick: () => {
                      deleteCompatibilityAnswer(answer.id, user.id)
                        .then(() => refreshCompatibilityAll())
                        .catch((e) => {
                          toast.error(e.message)
                        })
                        .finally(() => {})
                    },
                  },
                ]}
                closeOnClick
                menuWidth="w-40"
              />
            </>
          )}
          {isCurrentUser && !isAnswered && !isSkipped && (
            <>
              <DropdownMenu
                items={[
                  {
                    name: t('answers.menu.skip', 'Skip'),
                    icon: <TrashIcon className="size-icon" />,
                    onClick: () => {
                      submitCompatibilityAnswer(getEmptyAnswer(user.id, question.id))
                        .then(() => {
                          refreshCompatibilityAll()
                        })
                        .catch((e) => {
                          toast.error(e.message)
                        })
                        .finally(() => {})
                    },
                  },
                ]}
                closeOnClick
                menuWidth="w-40"
              />
            </>
          )}
        </Row>
      </Row>
      {/* The chosen answer is the value of the question above it, exactly as "Student" is the value of
          "Work" — so it gets the value treatment rather than a pill. Pills in this design mean
          "clickable", and this one never was. */}
      {answerText && !isHiddenUntilYouAnswer && (
        <div className="text-body text-fg mt-1" data-testid="profile-compatibility-question-answer">
          {answerText}
        </div>
      )}
      {/* Free text the member wrote themselves — the only sentence in the block that is theirs, so it
          keeps the serif italic the tagline uses. The keyline it used to hang off is gone.
          In `fg`, as the tagline is: it was `fg-subtle`, the quietest step there is, which put the
          one sentence the member wrote below the question (boilerplate) and level with a caption.
          The face already tells it apart from the chosen option above it, so it needs no dimming.
          Trimmed, because a note saved with a trailing space or line break pushed the closing quote
          away from the last word, or onto a line of its own.
          `max-w-lg`: it is a sentence to read, and across the full column a long one ran past
          100 characters a line. The tagline is capped for the same reason. Not `max-w-prose`: `ch`
          is the width of a zero, and this italic is narrower, so 65ch still held 93 characters.
          32rem holds about 80.
          Upright since 2026-12-18, with the tagline: the italic at 16px was the hardest text on the
          page to read. The serif and the quote marks still tell it apart from the option.
          In the body face since 2026-12-19: without the italic, Newsreader at 16px was only a second
          text face between two lines of Atkinson, narrower and lighter than both, on the longest
          sentence of the block. The bio, the other long text a member writes, is in the body face
          too. The quote marks and the `gap-2` of the block tell it apart from the option; the serif
          stays on the tagline, which is set at a heading size. */}
      {answer?.explanation?.trim() && !isHiddenUntilYouAnswer && (
        <div
          className="text-body text-fg max-w-lg"
          data-testid="profile-compatibility-question-answer-explanation"
        >
          <Linkify text={`“${answer.explanation.trim()}”`} />
        </div>
      )}
      {distinctPreferredAnswersText.length > 0 && !isHiddenUntilYouAnswer && (
        <div
          className="text-small text-fg-muted mt-1"
          data-testid="profile-compatibility-question-acceptable-answer"
        >
          {/* Sentence case and a colon. It was tracked-out capitals, which in German ("EBENFALLS
              AKZEPTABEL") pushed the answers themselves onto a second line. */}
          <span className="text-fg-muted mr-1.5 font-medium">
            {preferredDoesNotIncludeAnswerText
              ? t('answers.display.acceptable', 'Acceptable')
              : t('answers.display.also_acceptable', 'Also acceptable')}
            :
          </span>
          {distinctPreferredAnswersText.map((text, i) => (
            <span key={text}>
              {/* A semicolon, not a comma: the options have commas of their own ("Take time, then
                  talk"), so two of them joined by one read as a single sentence. */}
              {i > 0 && '; '}
              {text}
            </span>
          ))}
        </div>
      )}
      {/* Takes the place of the answer, so the row still has a value under its question — here the
          value is what the reader has to do to see it.
          Now only a tease, and only when there is a note: that the member wrote one, never a word
          of it, since a note is often the part worth answering for. A hidden row without one has
          nothing under its question. The "Answer yourself" button sits in the badge slot, where
          "Fits" goes on a readable row, and the rule is stated once above the list. It was a
          "Hidden" label, the sentence "Answer this prompt to see {name}'s answer" and the button,
          repeated on every hidden row. */}
      {isHiddenUntilYouAnswer && answer?.explanation?.trim() && (
        <div
          className="text-small text-fg-muted mt-1"
          data-testid="profile-compatibility-question-hidden"
        >
          {t('answers.display.added_note', '{name} added a note', {
            name: shortenName(user.name),
          })}
        </div>
      )}
      {!isAnswered && (
        <Row className="flex-wrap gap-2 mt-0">
          {sortBy(Object.entries(question.multiple_choice_options), 1)
            .map(([label]) => label)
            .map((label, i) => (
              <button
                key={label}
                onClick={() => {
                  const _answer = getEmptyAnswer(user.id, question.id)
                  _answer.multiple_choice = i
                  setNewAnswer(_answer)
                  setEditOpen(true)
                }}
                className={cn(buttonClass('2xs', 'quiet'), 'w-fit gap-1 text-small')}
              >
                {label}
              </button>
            ))}
        </Row>
      )}
      <Col className={'sm:hidden'}>
        {comparedProfile && isAnswered && (
          <Row className="w-full justify-end sm:hidden">
            <CompatibilityDisplay
              question={question}
              profile1={profile}
              answer1={answer}
              answer2={comparedAnswer}
              refreshAnswer2={refreshComparedAnswers}
              profile2={comparedProfile as Profile}
              currentUserIsComparedProfile={!fromProfilePage}
              currentUser={currentUser}
              isHiddenUntilYouAnswer={isHiddenUntilYouAnswer}
            />
          </Row>
        )}
        {isCurrentUser && isAnswered && (
          <Row className="w-full justify-end sm:hidden">
            <ImportanceButton importance={answer.importance} onClick={() => setEditOpen(true)} />
          </Row>
        )}
        {/*{question.importance_score > 0 && <div className="text-ink-500 text-sm">Core Question</div>}*/}
      </Col>
      {showCommunityInfo && (
        // The two stats used to be a short count and a spelled-out sentence, which separated
        // themselves. Now they are both icon-and-number, so they need the gap.
        <Row className={'gap-3'}>
          {shortenedPopularity && (
            <Tooltip
              text={t(
                'answers.content.people_answered',
                '{count} people have answered this prompt',
                {count: String(shortenedPopularity)},
              )}
            >
              <Row className="select-none items-center text-small guidance">
                {shortenedPopularity}
                <UserIcon className="size-icon-sm" />
              </Row>
            </Tooltip>
          )}
          <CommunityImportance
            className="ml-auto"
            percent={question.community_importance_percent}
          />
        </Row>
      )}
      <Modal open={editOpen} setOpen={setEditOpen} size="lg">
        <Col className={cn(MODAL_CLASS, ANSWER_MODAL_PANEL_CLASS)}>
          <AnswerCompatibilityQuestionContent
            key={`edit answer.id`}
            question={question}
            answer={newAnswer}
            user={user}
            onSubmit={() => {
              setEditOpen(false)
              refreshCompatibilityAll()
            }}
            isLastQuestion={true}
            noSkip={isAnswered}
          />
        </Col>
      </Modal>
    </Col>
  )
}

function CompatibilityDisplay(props: {
  question: QuestionWithStats
  profile1?: Profile
  profile2: Profile
  answer1: rowFor<'compatibility_answers'>
  // Handed down from the list, which loads every compared answer in a single request.
  answer2?: rowFor<'compatibility_answers'>
  refreshAnswer2?: () => void
  currentUserIsComparedProfile: boolean
  currentUser: User | null | undefined
  // This prompt's answer is covered until the reader answers it themselves: the comparison modal —
  // reachable from the importance badge, which stays visible — shows the nudge instead of their
  // accepted answers. The badge row keeps its "Answer yourself" button, the row's one way to answer:
  // it was dropped here while the block carried a button of its own, which is gone.
  isHiddenUntilYouAnswer?: boolean
  className?: string
}) {
  const {
    question,
    profile1,
    profile2,
    answer1,
    answer2,
    refreshAnswer2,
    currentUserIsComparedProfile,
    currentUser,
    isHiddenUntilYouAnswer,
  } = props

  const t = useT()

  const [open, setOpen] = useState(false)

  if (!profile1 || profile1.id === profile2.id) return null

  const showCreateAnswer =
    (!answer2 || answer2.importance == -1) && currentUserIsComparedProfile && !!currentUser

  const isCurrentUser = currentUser?.id === profile2.user_id

  const answerCompatibility = answer2
    ? getAnswerCompatibility(answer1, answer2)
    : //getScoredAnswerCompatibility(answer1, answer2)
      undefined
  const user1 = profile1.user
  const user2 = profile2.user

  const importanceScore = answer1.importance

  return (
    <Row className="gap-2">
      <ImportanceButton importance={importanceScore} onClick={() => setOpen(true)} />

      {showCreateAnswer || answerCompatibility === undefined || !answer2 ? (
        <AnswerCompatibilityQuestionButton
          user={currentUser}
          otherQuestions={[question]}
          refreshCompatibilityAll={refreshAnswer2 ?? (() => {})}
          size="sm"
          singlePrompt
        />
      ) : (
        <>
          {/* Still a button, still opens the comparison modal — only the weight changed. Outlined
              rather than filled: two solid badges per prompt, stacked down a long column, drowned the
              questions they were annotating. */}
          <button
            onClick={() => setOpen(true)}
            // The shared compact button (28px, sentence case), coloured by the outcome. It was a
            // hand-built 24px pill in tracked capitals.
            className={cn(
              buttonClass('2xs', 'quiet'),
              'whitespace-nowrap',
              coloredRingFocus,
              answerCompatibility
                ? 'ring-success/50 text-success-fg hover:bg-success/15 hover:text-success-fg hover:ring-success'
                : 'ring-danger/50 text-danger-fg hover:bg-danger/15 hover:text-danger-fg hover:ring-danger',
            )}
          >
            {answerCompatibility
              ? t('answers.compatible', 'Fits')
              : t('answers.incompatible', "Doesn't fit")}
          </button>
        </>
      )}
      {/* Same width as the answer modal, so comparing doesn't feel cramped next to answering. */}
      <Modal open={open} setOpen={setOpen} size="lg">
        <Col className={cn(MODAL_CLASS, ANSWER_MODAL_PANEL_CLASS, 'items-stretch!')}>
          {/* Same header as the answer screen — category tag, then the prompt in the heading serif —
              so comparing reads as the other half of answering. */}
          <Col className="shrink-0 gap-2">
            <Row className="items-center gap-2">
              {answerCompatibility !== undefined && (
                <span
                  className={cn(
                    'w-fit rounded-full border px-2 py-0.5 text-caption font-medium',
                    answerCompatibility
                      ? 'border-success/40 text-success-fg'
                      : 'border-danger/40 text-danger-fg',
                  )}
                >
                  {answerCompatibility
                    ? t('answers.compatible', 'Fits')
                    : t('answers.incompatible', "Doesn't fit")}
                </span>
              )}
              {question.category && (
                <CompatibilityCategoryTag className="ml-auto" category={question.category} />
              )}
            </Row>
            <h2 className="font-heading text-fg text-lead leading-snug sm:text-lead/7">
              {question.question}
            </h2>
          </Col>
          <Col className={cn('w-full min-h-0 flex-1 gap-1 pb-4 pr-1', SCROLLABLE_MODAL_CLASS)}>
            {/* On `isHiddenUntilYouAnswer` alone. It was `!answer2 && …`, and a prompt the reader
                skipped is a hidden row whose `answer2` exists (importance -1): the badge opened the
                whole comparison there, their answer and their note included. */}
            {isHiddenUntilYouAnswer ? (
              <Col className="items-start gap-3">
                <div className="text-fg-muted text-small">
                  {t(
                    'answers.display.answer_to_reveal',
                    "Answer this prompt to see {name}'s answer",
                    {
                      name: shortenName(user1.name),
                    },
                  )}
                </div>
                <AnswerCompatibilityQuestionButton
                  user={currentUser}
                  otherQuestions={[question]}
                  refreshCompatibilityAll={refreshAnswer2 ?? (() => {})}
                  size="sm"
                />
              </Col>
            ) : (
              <AnswerComparison
                question={question}
                sides={
                  answer2
                    ? [
                        {name: shortenName(user2.name), answer: answer2, isYou: isCurrentUser},
                        {name: shortenName(user1.name), answer: answer1},
                      ]
                    : [{name: shortenName(user1.name), answer: answer1}]
                }
              />
            )}
          </Col>
        </Col>
      </Modal>
    </Row>
  )
}

// Keyboard focus on a badge whose edge is coloured (gold, green, red): the edge itself turns to the
// focus colour. The default offset outline around a gold edge drew two rings.
const coloredRingFocus =
  'outline-hidden focus-visible:ring-2 focus-visible:ring-focus focus-visible:hover:ring-focus'

function ImportanceDisplay(props: {importance: number}) {
  const {importance} = props
  const t = useT()
  return (
    <span className={cn('w-fit')}>
      {t(
        `answers.importance.${importance}`,
        sentenceCase(getStringKeyFromNumValue(importance, IMPORTANCE_CHOICES) as string),
      )}
    </span>
  )
}

function ImportanceButton(props: {importance: number; onClick: () => void; className?: string}) {
  const {importance, onClick, className} = props

  // Outlined rather than filled, and no fixed width: importance is an annotation on the question, and
  // a solid amber block per prompt read louder than the questions themselves down a long column. The
  // ramp still steps down, now through border and text weight instead of a background.
  // Classes, not inline colours: the ramp is a design decision, so it goes through the roles.
  // Every level labels itself in `fg`, like any other hairline control in the row ("Answer
  // yourself" sits right beside it): gold on "Important" too put a brown label on nearly every
  // prompt. The words carry the level; only the top one is set apart.
  const importanceColors = {
    // Very Important — a stronger edge and a heavier label. Not gold: in dark, gold is the focus
    // colour and the hover edge, so a resting "Very important" looked focused.
    3: 'ring-line-strong font-semibold',
    // Important
    2: '',
    // Somewhat Important
    1: '',
    // Not Important
    0: '',
  }

  const colors =
    // `??`, not `||`: the plain levels are an empty string, which `||` took for missing.
    importanceColors[importance as keyof typeof importanceColors] ?? importanceColors[3]

  return (
    <button
      onClick={onClick}
      // The shared compact button: 28px, caption size, sentence case. It was a 24px pill in 10px
      // tracked capitals with its colours in an inline style.
      className={cn(
        buttonClass('2xs', 'quiet'),
        'whitespace-nowrap',
        coloredRingFocus,
        colors,
        className,
      )}
    >
      <ImportanceDisplay importance={importance} />
    </button>
  )
}

function getStringKeyFromNumValue(value: number, map: Record<string, number>): string | undefined {
  const choices = Object.keys(map) as (keyof typeof map)[]
  return choices.find((choice) => map[choice] === value)
}
