import {APIError} from 'common/api/utils'
import {
  type AssistantAnswer,
  type AssistantBoxPage,
  assistantPage,
  assistantPageKey,
  MAX_ASSISTANT_QUESTION_LENGTH,
  MIN_ASSISTANT_QUESTION_LENGTH,
} from 'common/assistant'
import {logApiError} from 'common/logger'
import Link from 'next/link'
import {FormEvent, useId, useState} from 'react'
import {Button, buttonClass} from 'web/components/buttons/button'
import {AiMark} from 'web/components/widgets/ai-mark'
import {fieldLabel} from 'web/components/widgets/form-field'
import {Input} from 'web/components/widgets/input'
import {useProfile} from 'web/hooks/use-profile'
import {api} from 'web/lib/api'
import {useLocale, useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/** What came back for the question shown: an answer, no answer, or why there is none to show. */
type Outcome =
  | {kind: 'answer'; question: string; answer: AssistantAnswer}
  | {kind: 'limit'; question: string}
  | {kind: 'failed'; question: string}

/** Where "Write to us" leads from a page that is not /contact: the form, with the question in it. */
export const contactHrefFor = (question: string) =>
  `/contact?question=${encodeURIComponent(question)}`

/**
 * The help assistant's question box, on /help, /faq and /contact (docs/ai-assistant.md).
 *
 * A language model answers from the public pages; the box shows the answer as plain text and the
 * pages it came from, and sends to the contact form when the pages do not answer, when the asker
 * has reached the limit, and when the model is down. It never shows a link the model wrote: the
 * pages are picked from `ASSISTANT_PAGES` by path.
 *
 * `data-assistant-skip` keeps the box out of what the assistant reads: /help and /faq are among its
 * pages, and its own label is not their content.
 */
export function AskBox(props: {
  page: AssistantBoxPage
  className?: string
  /** On /contact: put the question in the form on the page instead of navigating to it. */
  onWriteToUs?: (question: string) => void
}) {
  const {page, className, onWriteToUs} = props
  const t = useT()
  const {locale} = useLocale()
  const id = useId()
  const [question, setQuestion] = useState('')
  const [asking, setAsking] = useState(false)
  const [outcome, setOutcome] = useState<Outcome | undefined>(undefined)

  // Not drawn for a member who turned third-party AI off (docs/third-party-ai.md): a question
  // typed here goes to a model. The contact form on the same pages reaches a person.
  const profile = useProfile()

  const trimmed = question.trim()

  const ask = async (e: FormEvent) => {
    e.preventDefault()
    if (asking || trimmed.length < MIN_ASSISTANT_QUESTION_LENGTH) return
    setAsking(true)
    try {
      const answer = await api('ask-help', {question: trimmed, page, locale})
      setOutcome({kind: 'answer', question: trimmed, answer})
    } catch (error) {
      const limited = error instanceof APIError && error.code === 429
      if (!limited) logApiError('ask-help', error)
      setOutcome({kind: limited ? 'limit' : 'failed', question: trimmed})
    } finally {
      setAsking(false)
    }
  }

  if (profile?.third_party_ai === false) return null

  return (
    <section data-assistant-skip className={cn('w-full max-w-2xl', className)}>
      <form onSubmit={ask}>
        {/* The mark stands beside the label, not inside it: a button in a label is read out as part
            of the field's name. Its tooltip carries what the notice commented out below said. */}
        <div className="flex items-center gap-2">
          <label htmlFor={id} className={fieldLabel}>
            {t('assistant.label', 'Ask a question about Compass')}
          </label>
          <AiMark
            text={t(
              'ai_mark.assistant',
              "An AI model (Google's Gemini) answers from our public pages. It may make mistakes but the pages it links are the reference. Your question is sent to it with nothing about you.",
            )}
          />
        </div>
        <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
          <Input
            id={id}
            type="text"
            className="w-full"
            maxLength={MAX_ASSISTANT_QUESTION_LENGTH}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={t('assistant.placeholder', 'Who can read my profile?')}
            aria-describedby={`${id}-help`}
            enterKeyHint="send"
          />
          <Button
            type="submit"
            color="secondary"
            size="lg"
            className="shrink-0 self-start"
            loading={asking}
            disabled={trimmed.length < MIN_ASSISTANT_QUESTION_LENGTH}
          >
            {t('assistant.ask', 'Ask')}
          </Button>
        </div>
        {/*<div id={`${id}-help`}>*/}
        {/*  <MarkdownBody className={cn(fieldHelp, 'mt-2 text-small/5!')}>*/}
        {/*    {t(*/}
        {/*      'assistant.notice',*/}
        {/*      'An AI model answers from our public pages. [What we do with them](/privacy#ai-features-and-what-we-send-them).',*/}
        {/*      {months: ASSISTANT_RETENTION_MONTHS},*/}
        {/*    )}*/}
        {/*  </MarkdownBody>*/}
        {/*</div>*/}
      </form>

      {/* Announced: the answer arrives with focus still in the field or on the button. */}
      <div role="status" aria-live="polite">
        {outcome && !asking && <OutcomeBlock outcome={outcome} onWriteToUs={onWriteToUs} />}
      </div>
    </section>
  )
}

function OutcomeBlock(props: {outcome: Outcome; onWriteToUs?: (question: string) => void}) {
  const {outcome, onWriteToUs} = props
  const t = useT()
  const {question} = outcome
  const answer = outcome.kind === 'answer' ? outcome.answer : undefined

  if (answer?.answered && answer.answer) {
    const pages = answer.sources.flatMap((path) => assistantPage(path) ?? [])
    return (
      <div className="mt-5 border-l-2 border-line pl-4">
        <p className="m-0 max-w-prose whitespace-pre-line text-body text-fg">{answer.answer}</p>
        {pages.length > 0 && (
          <p className="mt-3 mb-0 text-small text-fg-muted">
            {t('assistant.sources', 'From:')}{' '}
            {pages.map((source, i) => (
              <span key={source.path}>
                {i > 0 && ', '}
                <Link
                  href={source.path}
                  className="font-medium text-accent-fg underline decoration-accent/35 underline-offset-2 transition-colors hover:decoration-accent"
                >
                  {t(assistantPageKey(source.path), source.title)}
                </Link>
              </span>
            ))}
          </p>
        )}
        <p className="mt-3 mb-0 text-small text-fg-muted">
          {t('assistant.not_enough', 'Not what you needed?')}{' '}
          <WriteToUs question={question} onWriteToUs={onWriteToUs} inline />
        </p>
      </div>
    )
  }

  const message =
    outcome.kind === 'limit'
      ? t(
          'assistant.limit',
          'The assistant takes a limited number of questions an hour, and that number is reached. A person on the team can answer yours.',
        )
      : outcome.kind === 'failed'
        ? t(
            'assistant.failed',
            'The assistant could not be reached. Ask again in a moment, or send your question to the team.',
          )
        : t(
            'assistant.unanswered',
            'Our pages do not answer that. Send your question to the team and a person will.',
          )

  return (
    <div className="mt-5 border-l-2 border-line pl-4">
      <p className="m-0 max-w-prose text-body text-fg">{message}</p>
      <div className="mt-3">
        <WriteToUs question={question} onWriteToUs={onWriteToUs} />
      </div>
    </div>
  )
}

/** The handover to a person: the contact form, with the question already in it. */
function WriteToUs(props: {
  question: string
  onWriteToUs?: (question: string) => void
  inline?: boolean
}) {
  const {question, onWriteToUs, inline} = props
  const t = useT()
  const label = t('assistant.write_to_us', 'Write to us')
  const linkClass =
    'font-medium text-accent-fg underline decoration-accent/35 underline-offset-2 transition-colors hover:decoration-accent'

  if (onWriteToUs) {
    return inline ? (
      <button type="button" className={linkClass} onClick={() => onWriteToUs(question)}>
        {label}
      </button>
    ) : (
      <Button color="secondary" size="md" onClick={() => onWriteToUs(question)}>
        {label}
      </Button>
    )
  }
  return (
    <Link
      href={contactHrefFor(question)}
      className={inline ? linkClass : buttonClass('md', 'secondary')}
    >
      {label}
    </Link>
  )
}
