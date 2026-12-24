import {debug} from 'common/logger'
import {presentCompatibilityCategories} from 'common/profiles/compatibility-categories'
import {User} from 'common/user'
import {debounce} from 'lodash'
import {Pin} from 'lucide-react'
import Link from 'next/link'
import {useCallback, useEffect, useMemo, useRef, useState} from 'react'
import {CompatibilityAnswerBlock} from 'web/components/answers/compatibility-questions-display'
import {CompatibilityCategoryFilter, matchesCategory} from 'web/components/compatibility/category'
import {
  CompatibilityPageSkeleton,
  CompatibilityQuestionsSkeleton,
} from 'web/components/compatibility/compatibility-skeletons'
import {
  compareBySort,
  CompatibilitySort,
  CompatibilitySortWidget,
  isMatchingSearch,
} from 'web/components/compatibility/sort-widget'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {UncontrolledTabs} from 'web/components/layout/tabs'
import {EnglishOnlyWarning} from 'web/components/news/english-only-warning'
import {PageBase} from 'web/components/page-base'
import {SEO} from 'web/components/SEO'
import {Input} from 'web/components/widgets/input'
import {CompassLoadingIndicator} from 'web/components/widgets/loading-indicator'
import {pillBase, pillSelectedWhenChecked, pillUnselected} from 'web/components/widgets/pill'
import {linkClass} from 'web/components/widgets/site-link'
import {Skeleton, SkeletonBar} from 'web/components/widgets/skeleton'
import {Title} from 'web/components/widgets/title'
import {LoadMoreUntilNotVisible} from 'web/components/widgets/visibility-observer'
import {useIsMobile} from 'web/hooks/use-is-mobile'
import {usePinnedQuestionIds} from 'web/hooks/use-pinned-question-ids'
import {
  useCompatibilityQuestionsWithAnswerCount,
  useUserCompatibilityAnswers,
} from 'web/hooks/use-questions'
import {useRedirectIfSignedOut} from 'web/hooks/use-redirect-if-signed-out'
import {useUser} from 'web/hooks/use-user'
import {useT} from 'web/lib/locale'
import {QuestionWithAnswer} from 'web/lib/supabase/questions'
import {cn} from 'web/lib/util/cn'

export default function CompatibilityPage() {
  const user = useUser()
  // Signed out goes to sign-in (and comes back here afterwards), same as `/settings`.
  useRedirectIfSignedOut()
  const isMobile = useIsMobile()
  const sep = isMobile ? '\n' : ''
  const [searchTerm, setSearchTerm] = useState('')
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('')
  // What the community marks important is the most useful first read of a long list — for the
  // unanswered tab especially, where "important to you" has nothing to sort by yet.
  const [sort, setSort] = useState<CompatibilitySort>('community_importance')
  const [pinnedOnly, setPinnedOnly] = useState(false)
  const [category, setCategory] = useState<string | null>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const {compatibilityAnswers, refreshCompatibilityAnswers} = useUserCompatibilityAnswers(user?.id)
  const {compatibilityQuestions, refreshCompatibilityQuestions, isLoading} =
    useCompatibilityQuestionsWithAnswerCount()
  const {pinnedQuestionIds, refreshPinnedQuestionIds} = usePinnedQuestionIds()
  const t = useT()

  // Debounce keyword changes
  const debouncedSetKeyword = useMemo(
    () => debounce((value: string) => setDebouncedSearchTerm(value), 500),
    [],
  )

  useEffect(() => {
    debouncedSetKeyword(searchTerm)
    // Cleanup debounce on unmount
    return () => debouncedSetKeyword.cancel()
  }, [searchTerm, debouncedSetKeyword])

  const questionsWithAnswers = useMemo(() => {
    if (!compatibilityQuestions) return []

    const answerMap = new Map(compatibilityAnswers?.map((a) => [a.question_id, a]) ?? [])

    const withAnswers = compatibilityQuestions
      .map((q) => ({
        ...q,
        answer: answerMap.get(q.id),
      }))
      .filter((qna) => {
        const matchesSearch = isMatchingSearch(qna, debouncedSearchTerm)
        const isPinned = pinnedQuestionIds?.includes(qna.id)
        return matchesSearch && matchesCategory(qna, category) && (!pinnedOnly || isPinned)
      })

    return withAnswers.sort((a, b) => {
      return compareBySort(a, b, sort)
    }) as QuestionWithAnswer[]
  }, [
    compatibilityQuestions,
    compatibilityAnswers,
    sort,
    debouncedSearchTerm,
    pinnedQuestionIds,
    pinnedOnly,
    category,
  ])

  // Built from every question, not from the filtered list, so picking one domain does not remove
  // the others from the control you picked it in.
  const categories = useMemo(
    () => presentCompatibilityCategories(compatibilityQuestions ?? []),
    [compatibilityQuestions],
  )

  const {answered, notAnswered, skipped} = useMemo(() => {
    const answered: QuestionWithAnswer[] = []
    const notAnswered: QuestionWithAnswer[] = []
    const skipped: QuestionWithAnswer[] = []

    questionsWithAnswers.forEach((q) => {
      if (q.answer) {
        if (q.answer.multiple_choice === -1) {
          skipped.push(q)
        } else {
          answered.push(q)
        }
      } else {
        notAnswered.push(q)
      }
    })

    return {answered, notAnswered, skipped}
  }, [questionsWithAnswers])

  useEffect(() => {
    if (user?.id) {
      Promise.all([refreshCompatibilityAnswers(), refreshCompatibilityQuestions()]).finally(() =>
        debug('refreshed compatibility'),
      )
    }
  }, [user?.id])

  const refreshCompatibilityAll = useCallback(() => {
    refreshCompatibilityAnswers()
    refreshCompatibilityQuestions()
    refreshPinnedQuestionIds()
  }, [refreshCompatibilityAnswers, refreshCompatibilityQuestions, refreshPinnedQuestionIds])

  // The number in a tab's title. While the questions are on their way it is not known, and "(0)"
  // over the outline of the questions said there were none: "…" then, which keeps the tab's two
  // lines on a phone.
  const tabCount = (questions: QuestionWithAnswer[]) =>
    isLoading && !compatibilityQuestions?.length ? '…' : questions.length

  // The title and the note under it, which need nothing from the server: drawn before the account
  // is known too, so they do not move when the questions arrive.
  const head = (
    <>
      <Title className="mb-3 sm:mb-3">
        {t('compatibility.title', 'Your compatibility questions')}
      </Title>
      {/* Where the number these feed is explained. The prompts are the heaviest row of the score
          but no longer the whole of it. */}
      <p className="text-fg-muted mb-6 max-w-prose text-body">
        {t(
          'compatibility.page_note',
          'Your answers count the most towards your compatibility score with someone. Your profiles supply the rest.',
        )}{' '}
        <Link href="/compatibility-score" className={cn('text-accent-fg', linkClass)}>
          {t('compatibility.page_note_link', 'How the score is computed')}
        </Link>
      </p>
    </>
  )

  return (
    <PageBase trackPageView={'compatibility'}>
      <SEO
        title={t('compatibility.seo.title', 'Compatibility')}
        description={t(
          'compatibility.seo.description',
          'View and manage your compatibility questions',
        )}
        url={`/compatibility`}
      />
      {user ? (
        <Col className="w-full p-4">
          {head}
          {/* One 48px row: search, then the two filters, with the sort pushed to the far edge because
              it orders the list rather than narrowing it. No per-control margins: `Select` is
              `self-start` by default, so a `mt-4` on one of them made the row taller and left the
              three controls on three different baselines. */}
          <Row className="mb-6 flex-wrap items-center gap-2">
            <Input
              ref={searchInputRef}
              value={searchTerm}
              placeholder={t('compatibility.search_placeholder', 'Search questions and answers...')}
              className={'w-full sm:w-80 xl:w-100'}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                setSearchTerm(e.target.value)
              }}
              searchIcon
            />
            {/* The outline of the category filter while the questions load: the filter comes with
                them, and without it the sort stood on the first line, then dropped to a second
                one, and the tabs with it, when the filter arrived. */}
            {isLoading && categories.length === 0 && (
              <Skeleton quiet className="self-center">
                <SkeletonBar className="h-12 w-36 rounded-full" />
              </Skeleton>
            )}
            <CompatibilityCategoryFilter
              size="toolbar"
              className="self-center"
              category={category}
              setCategory={setCategory}
              categories={categories}
            />
            {/* A toggle pill, not a checkbox: in a row of pills a bare box and label read as a form
                answer that had drifted into the toolbar. */}
            <button
              type="button"
              role="switch"
              aria-checked={pinnedOnly}
              onClick={() => setPinnedOnly(!pinnedOnly)}
              className={cn(pillBase, pillUnselected, pillSelectedWhenChecked, 'h-12 px-4')}
            >
              <Pin aria-hidden className="size-icon-sm" />
              {t('compatibility.pinned_only', 'Pinned only')}
            </button>
            <CompatibilitySortWidget
              size="toolbar"
              className="self-center sm:ml-auto"
              sort={sort}
              setSort={setSort}
              user={user}
            />
          </Row>
          <EnglishOnlyWarning />
          <UncontrolledTabs
            trackingName={'compatibility page'}
            name={'compatibility-page'}
            tabs={[
              {
                title: `${t('compatibility.tabs.answered', 'Answered')} ${sep}(${tabCount(answered)})`,
                content: (
                  <QuestionList
                    questions={answered}
                    status="answered"
                    isLoading={isLoading}
                    user={user}
                    refreshCompatibilityAll={refreshCompatibilityAll}
                    searchTerm={searchTerm}
                  />
                ),
              },
              {
                title: `${t('compatibility.tabs.to_answer', 'To Answer')} ${sep}(${tabCount(notAnswered)})`,
                content: (
                  <QuestionList
                    questions={notAnswered}
                    status="not-answered"
                    isLoading={isLoading}
                    user={user}
                    refreshCompatibilityAll={refreshCompatibilityAll}
                    searchTerm={searchTerm}
                  />
                ),
              },
              {
                title: `${t('compatibility.tabs.skipped', 'Skipped')} ${sep}(${tabCount(skipped)})`,
                content: (
                  <QuestionList
                    questions={skipped}
                    status="skipped"
                    isLoading={isLoading}
                    user={user}
                    refreshCompatibilityAll={refreshCompatibilityAll}
                    searchTerm={searchTerm}
                  />
                ),
              },
            ]}
          />
        </Col>
      ) : user === undefined ? (
        // The account is not known yet: the page's own title and note, then the outline of the
        // controls and of the questions, each where the page puts it once it knows the account.
        <Col className="w-full p-4">
          {head}
          <CompatibilityPageSkeleton />
        </Col>
      ) : (
        // Either auth is still resolving or the redirect to sign-in is on its way out.
        <Col className="items-center">
          <CompassLoadingIndicator />
        </Col>
      )}
    </PageBase>
  )
}

function QuestionList({
  questions,
  status,
  isLoading,
  user,
  refreshCompatibilityAll,
  searchTerm,
}: {
  questions: QuestionWithAnswer[]
  status: 'answered' | 'not-answered' | 'skipped'
  isLoading: boolean
  user: User
  refreshCompatibilityAll: () => void
  searchTerm: string
}) {
  const t = useT()
  const BATCH_SIZE = 100
  const [visibleCount, setVisibleCount] = useState(BATCH_SIZE)

  // Reset pagination when the questions list changes (e.g., switching tabs or refreshed data)
  useEffect(() => {
    // debug('resetting pagination')
    setVisibleCount(BATCH_SIZE)
  }, [questions])

  const loadMore = useCallback(async () => {
    debug('start loadMore')
    if (visibleCount >= questions.length) return false
    debug('loading more', visibleCount)
    setVisibleCount((prev) => Math.min(prev + BATCH_SIZE, questions.length))
    debug('end loadMore')
    return true
  }, [visibleCount, questions.length])

  if (isLoading && questions.length === 0) {
    // The outline of the questions, with the gutters of the list below.
    return <CompatibilityQuestionsSkeleton />
  }

  if (!isLoading && questions.length === 0) {
    return (
      <div className="text-fg-subtle p-4">
        {searchTerm ? (
          t('compatibility.empty.no_results', 'No results for "{keyword}"', {
            keyword: searchTerm,
          })
        ) : (
          <>
            {status === 'answered' &&
              t('compatibility.empty.answered', "You haven't answered any questions yet.")}
            {status === 'not-answered' &&
              t('compatibility.empty.not_answered', 'All questions have been answered!')}
            {status === 'skipped' &&
              t('compatibility.empty.skipped', "You haven't skipped any questions.")}
          </>
        )}
      </div>
    )
  }

  const visibleQuestions = questions.slice(0, visibleCount)

  return (
    <div className="p-2">
      {visibleQuestions.map((q) => (
        <div
          key={q.id}
          className={cn(
            // No card and no gap between rows: each block already carries equal padding either side
            // of its own rule, and a wrapper's border, top padding and gap all landed below the rule.
            'px-2 transition-colors',
            isLoading && 'animate-pulse opacity-80',
          )}
        >
          <CompatibilityAnswerBlock
            key={q.answer?.question_id}
            question={q}
            answer={q.answer}
            yourQuestions={questions}
            user={user}
            isCurrentUser={true}
            showCategory
            refreshCompatibilityAll={refreshCompatibilityAll}
          />
        </div>
      ))}
      <LoadMoreUntilNotVisible loadMore={loadMore} />
    </div>
  )
}
