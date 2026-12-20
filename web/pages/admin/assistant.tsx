import {
  ASSISTANT_QUESTIONS_PAGE_SIZE,
  ASSISTANT_RETENTION_MONTHS,
  assistantPage,
  type AssistantQuestion,
  type AssistantQuestionFilter,
} from 'common/assistant'
import {IS_LOCAL} from 'common/hosting/constants'
import Link from 'next/link'
import {useEffect, useState} from 'react'
import {adminList, AdminNotAuthorized, AdminPage, adminRow} from 'web/components/admin/admin-layout'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {RelativeTimestampNoTooltip} from 'web/components/relative-timestamp'
import {ChoicesToggleGroup} from 'web/components/widgets/choices-toggle-group'
import {DateTimeTooltip} from 'web/components/widgets/datetime-tooltip'
import {Input} from 'web/components/widgets/input'
import {UserAvatarAndBadge} from 'web/components/widgets/user-link'
import {useAdmin} from 'web/hooks/use-admin'
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {cn} from 'web/lib/util/cn'

const FILTERS = {All: 'all', Unanswered: 'unanswered'} satisfies Record<
  string,
  AssistantQuestionFilter
>

/**
 * Every question asked to the help assistant, with what it answered (docs/ai-assistant.md). The
 * unanswered ones are the reason to read this page: each is a help entry that does not exist yet.
 */
export default function AdminAssistant() {
  const isAdmin = useAdmin()
  const authorized = isAdmin || IS_LOCAL

  const [filter, setFilter] = useState<AssistantQuestionFilter>('all')
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [limit, setLimit] = useState(ASSISTANT_QUESTIONS_PAGE_SIZE)

  // Ask the API once typing pauses, not on every keystroke.
  useEffect(() => {
    const timeout = setTimeout(() => setSearch(searchInput.trim()), 300)
    return () => clearTimeout(timeout)
  }, [searchInput])

  // A new filter starts again from the first page.
  useEffect(() => setLimit(ASSISTANT_QUESTIONS_PAGE_SIZE), [filter, search])

  const {data, refresh} = useAPIGetter(
    'get-assistant-questions',
    authorized ? {filter, search: search || undefined, limit} : undefined,
  )

  // Every change of filter or page is a new request with no data yet. Keep showing the last answer
  // meanwhile, so "Load more" does not blank the list it is adding to.
  const [shown, setShown] = useState(data)
  useEffect(() => {
    if (data) setShown(data)
  }, [data])
  const loading = !data

  if (!authorized) return <AdminNotAuthorized />

  const questions = shown?.questions ?? []
  const filtered = filter !== 'all' || !!search

  return (
    <AdminPage
      title="Assistant questions"
      meta={
        shown
          ? `${shown.total} in all, ${shown.last30Days} in the last 30 days, ${shown.unanswered} unanswered`
          : 'Loading…'
      }
      intro={`Every question asked in the box on /help, /faq and /contact, newest first, with the answer the model gave from the public pages. Unanswered means the pages did not hold the answer, or the model failed: each one is a help entry to write. Kept ${ASSISTANT_RETENTION_MONTHS} months.`}
      onRefresh={refresh}
    >
      <Col className="gap-6">
        {/* The search on its own line, at every width: beside the pills it was a 48px field in a
            row of 36px controls. */}
        <Col className="gap-3">
          <Row className="flex-wrap items-center gap-3">
            <ChoicesToggleGroup
              currentChoice={filter}
              choicesMap={FILTERS}
              setChoice={(choice) => choice && setFilter(choice)}
              allowDeselect={false}
            />
            {filtered && shown && (
              <span className="text-fg-muted text-small tabular-nums">
                {shown.matching} matching
              </span>
            )}
          </Row>
          <Input
            className="w-full sm:w-80"
            placeholder="Search questions, names, IPs"
            aria-label="Search assistant questions: question, answer, name, username or IP address"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            searchIcon
          />
        </Col>

        {shown && questions.length === 0 && (
          <div className="text-fg-muted text-small">
            {filtered ? 'No question matches these filters.' : 'Nobody has asked yet.'}
          </div>
        )}

        {questions.length > 0 && (
          // `pl-0`: globals.css gives every `ol` 8px of left padding for its numbers, which put the
          // rows 8px right of the title, the filter and "Load more".
          <ol className={cn(adminList, 'list-none pl-0', loading && 'opacity-60')}>
            {questions.map((question) => (
              <QuestionRow key={question.id} question={question} />
            ))}
          </ol>
        )}

        {shown && questions.length < shown.matching && (
          <Button
            className="self-start"
            color="secondary"
            size="sm"
            loading={loading}
            onClick={() => setLimit((l) => l + ASSISTANT_QUESTIONS_PAGE_SIZE)}
          >
            Load more ({shown.matching - questions.length} left)
          </Button>
        )}
      </Col>
    </AdminPage>
  )
}

function QuestionRow(props: {question: AssistantQuestion}) {
  const {question: q} = props

  return (
    <li className={cn(adminRow, 'flex flex-col gap-3')}>
      <Asker question={q} />

      <div className="max-w-prose font-medium text-fg">{q.question}</div>

      {q.answer ? (
        <div className="max-w-prose whitespace-pre-line text-small text-fg">{q.answer}</div>
      ) : (
        <div className="text-small text-danger-fg">
          {q.answered ? 'Answered, with nothing to show' : 'Not answered'}
        </div>
      )}

      {/* The time is here, not beside the asker: on a phone a long name or an IPv6 address pushed
          it to a different line from one row to the next. */}
      <Row className="flex-wrap gap-x-4 gap-y-1 text-fg-muted text-caption">
        <DateTimeTooltip time={q.createdTime} className="whitespace-nowrap">
          <RelativeTimestampNoTooltip time={q.createdTime} />
        </DateTimeTooltip>
        <span>Asked on /{q.page}</span>
        {q.locale && <span>Interface in {q.locale}</span>}
        {q.sources.length > 0 && (
          <span>
            From{' '}
            {q.sources.map((path, i) => (
              <span key={path}>
                {i > 0 && ', '}
                <Link href={path} className="underline underline-offset-2 hover:text-fg">
                  {assistantPage(path)?.title ?? path}
                </Link>
              </span>
            ))}
          </span>
        )}
      </Row>
    </li>
  )
}

/** Who asked: the member when signed in, and the address the question came from either way. */
function Asker(props: {question: AssistantQuestion}) {
  const {member, ip} = props.question
  const address = <span className="text-fg-muted text-caption tabular-nums">{ip ?? 'No IP'}</span>

  if (member) {
    return (
      <Row className="flex-wrap items-center gap-x-3 gap-y-1">
        <UserAvatarAndBadge user={member} />
        {address}
      </Row>
    )
  }
  return (
    <Row className="flex-wrap items-baseline gap-x-2">
      <span className="text-fg-muted">Visitor</span>
      {address}
    </Row>
  )
}
