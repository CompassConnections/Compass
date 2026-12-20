import {JSONContent} from '@tiptap/core'
import {useEditorState} from '@tiptap/react'
import {
  MAX_CONTACT_EMAIL_LENGTH,
  MAX_CONTACT_NAME_LENGTH,
  MAX_CONTACT_SUBJECT_LENGTH,
  MAX_DESCRIPTION_LENGTH,
} from 'common/envs/constants'
import {debug} from 'common/logger'
import {textToJSONContent} from 'common/util/parse'
import {useRouter} from 'next/router'
import {FormEvent, ReactNode, useEffect, useRef, useState} from 'react'
import toast from 'react-hot-toast'
import {AskBox} from 'web/components/assistant/ask-box'
import {Button, buttonClass} from 'web/components/buttons/button'
import {linkifyUrls} from 'web/components/editor/autolink'
import {Col} from 'web/components/layout/col'
import {FOOTER_SOCIALS} from 'web/components/site-footer'
import {TextEditor, useTextEditor} from 'web/components/widgets/editor'
import {fieldHelp, fieldLabel} from 'web/components/widgets/form-field'
import {sectionTitle} from 'web/components/widgets/headings'
import {Input} from 'web/components/widgets/input'
import {surface} from 'web/components/widgets/surface'
import {Title} from 'web/components/widgets/title'
import {useUser} from 'web/hooks/use-user'
import {api} from 'web/lib/api'
import {useT} from 'web/lib/locale' // added
import {cn} from 'web/lib/util/cn'

type Sender = {name: string; email: string}

const NO_SENDER: Sender = {name: '', email: ''}

/** One labelled field: label, then the control, then help. Only the message is required, so every
 *  other label says it is optional instead of the message carrying an asterisk. */
function Field(props: {
  id: string
  label: string
  optional?: boolean
  help?: string
  children: ReactNode
}) {
  const {id, label, optional, help, children} = props
  const t = useT()
  return (
    <Col className="w-full gap-1.5">
      <label htmlFor={id} className={fieldLabel}>
        {label}
        {optional && (
          <span className="ml-1.5 font-normal text-fg-muted">
            {t('contact.optional', '(optional)')}
          </span>
        )}
      </label>
      {children}
      {help && (
        <p id={`${id}-help`} className={fieldHelp}>
          {help}
        </p>
      )}
    </Col>
  )
}

export function ContactComponent() {
  const user = useUser()
  const t = useT() // use translations

  // A member is identified by their token, so only a visitor is asked who they are.
  const isVisitor = user === null

  const [sender, setSender] = useState<Sender>(NO_SENDER)
  const [subject, setSubject] = useState('')
  const [submitting, setSubmitting] = useState(false)
  // What the confirmation says depends on whether we have somewhere to reply to.
  const [sent, setSent] = useState<{canReply: boolean} | undefined>(undefined)

  const editor = useTextEditor({
    max: MAX_DESCRIPTION_LENGTH,
    defaultValue: '',
    // No placeholder: the field is labelled "Message" under a page titled "Contact", and a third
    // way of saying so is noise.
    nRowsMin: 6,
  })

  // The help assistant hands a question over when the pages do not answer it (docs/ai-assistant.md):
  // from the box on this page, or from /help and /faq as `?question=`. Either way it lands in the
  // message, for the sender to add to before sending.
  const messageRef = useRef<HTMLDivElement>(null)
  const writeQuestion = (question: string) => {
    if (!editor) return
    setSent(undefined)
    editor.commands.setContent(textToJSONContent(question))
    editor.commands.focus('end')
    messageRef.current?.scrollIntoView({block: 'center', behavior: 'smooth'})
  }
  const router = useRouter()
  const handedOver = typeof router.query.question === 'string' ? router.query.question : undefined
  const filledFromQuery = useRef(false)
  useEffect(() => {
    if (!editor || !handedOver || filledFromQuery.current) return
    filledFromQuery.current = true
    if (editor.isEmpty) editor.commands.setContent(textToJSONContent(handedOver))
  }, [editor, handedOver])

  // Subscribe to non-emptiness; the editor no longer re-renders us per keystroke (see editor.tsx).
  const hasMessage = useEditorState({
    editor,
    selector: ({editor}) => !!editor && !editor.isEmpty,
  })

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!editor || !hasMessage || submitting) return
    setSubmitting(true)
    linkifyUrls(editor)
    const name = sender.name.trim()
    const email = sender.email.trim()
    try {
      await api('contact', {
        content: editor.getJSON() as JSONContent,
        // Left out rather than sent empty: an empty string is not a valid email address.
        subject: subject.trim() || undefined,
        name: (isVisitor && name) || undefined,
        email: (isVisitor && email) || undefined,
      })
      editor.commands.clearContent()
      setSubject('')
      setSender(NO_SENDER)
      setSent({canReply: !isVisitor || !!email})
    } catch (err) {
      debug('contact failed', err)
      toast.error(
        t(
          'contact.toast.not_sent',
          'Your message was not sent. Try again, or write to hello@compassmeet.com.',
        ),
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Col className="mx-auto w-full max-w-2xl pb-8">
      <Title className="mb-2!">{t('contact.title', 'Contact')}</Title>
      <p className="mb-6 max-w-prose text-fg-muted">
        {/*{t('contact.intro_prefix', 'You can also contact us through this ')}*/}
        {/*<Link href={formLink}>{t('contact.form_link', 'feedback form')}</Link>*/}
        {/*{t('contact.intro_middle', ' or any of our ')}*/}
        {/*<Link href={'/social'}>{t('contact.socials', 'socials')}</Link>.*/}
        {t(
          'contact.intro',
          'A question, a bug, an idea, a press or partnership request: write to our team here.',
        )}
      </p>

      {/* Ask first: what the pages answer comes back at once, and what they do not goes into the
          form below. Not shown to someone who arrived with a question the assistant already had. */}
      {!sent && !handedOver && (
        <AskBox page="contact" className="mb-8" onWriteToUs={writeQuestion} />
      )}

      {sent ? (
        <div role="status" className={`${surface} p-6 sm:p-8`}>
          <h2 className={`${sectionTitle} mt-0`}>{t('contact.sent.title', 'Message sent')}</h2>
          <p className="mt-2 max-w-prose text-fg">
            {sent.canReply
              ? t(
                  'contact.sent.reply',
                  'Thank you. We read every message and will get back to you.',
                )
              : t(
                  'contact.sent.no_reply',
                  'Thank you. We read every message. You did not leave an email address, so we cannot reply to this one.',
                )}
          </p>
          <Button className="mt-5" color="secondary" size="lg" onClick={() => setSent(undefined)}>
            {t('contact.sent.another', 'Send another message')}
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className={`${surface} p-6 sm:p-8`}>
          <Col className="gap-5">
            {isVisitor && (
              <div className="grid w-full gap-5 sm:grid-cols-2">
                <Field id="contact-name" label={t('contact.name.label', 'Name')} optional>
                  <Input
                    id="contact-name"
                    type="text"
                    autoComplete="name"
                    maxLength={MAX_CONTACT_NAME_LENGTH}
                    value={sender.name}
                    onChange={(e) => setSender((s) => ({...s, name: e.target.value}))}
                  />
                </Field>
                <Field id="contact-email" label={t('contact.email.label', 'Email')} optional>
                  <Input
                    id="contact-email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    maxLength={MAX_CONTACT_EMAIL_LENGTH}
                    value={sender.email}
                    onChange={(e) => setSender((s) => ({...s, email: e.target.value}))}
                  />
                </Field>
              </div>
            )}
            <Field id="contact-subject" label={t('contact.subject.label', 'Subject')} optional>
              <Input
                id="contact-subject"
                type="text"
                maxLength={MAX_CONTACT_SUBJECT_LENGTH}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </Field>
            <Col ref={messageRef} className="w-full gap-1.5">
              {/* Not a <label>: the editor is a contenteditable, which `htmlFor` cannot point at. */}
              <span className={fieldLabel}>{t('contact.message.label', 'Message')}</span>
              <TextEditor editor={editor} />
            </Col>
            <Button
              type="submit"
              color="primary"
              size="lg"
              className="self-start"
              disabled={!hasMessage}
              loading={submitting}
            >
              {t('contact.send', 'Send message')}
            </Button>
          </Col>
        </form>
      )}

      {/* The channels the footer carries as icons, spelled out. This is the only place the native apps
          show them, since the apps don't render the footer. `#elsewhere` is linked from the FAQ. */}
      <section
        id="elsewhere"
        aria-labelledby="contact-elsewhere-title"
        className="mt-10 scroll-mt-20"
      >
        <h2 id="contact-elsewhere-title" className={sectionTitle}>
          {t('contact.elsewhere.title', 'Find us elsewhere')}
        </h2>
        <p className="mt-2 mb-4 max-w-prose text-fg-muted">
          {t(
            'contact.elsewhere.desc',
            'Join the community chat on Discord, follow announcements, or read the source code.',
          )}
        </p>
        <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
          {FOOTER_SOCIALS.map(({key, name, href, icon: Icon, rel}) => (
            <li key={key}>
              <a
                href={href}
                target="_blank"
                rel={rel ? `${rel} noopener noreferrer` : 'noopener noreferrer'}
                className={cn(buttonClass('md', 'secondary'), 'gap-2.5')}
              >
                <Icon className="size-icon-sm" aria-hidden="true" />
                {t(key, name)}
              </a>
            </li>
          ))}
        </ul>
      </section>
    </Col>
  )
}
