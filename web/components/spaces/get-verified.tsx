import {XMarkIcon} from '@heroicons/react/24/outline'
import {CheckCircleIcon} from '@heroicons/react/24/solid'
import {APIError} from 'common/api/utils'
import {getSocialLinkValues, getSocialUrl, type Socials} from 'common/socials'
import {
  isLinkedinUrl,
  MAX_VERIFICATION_FILE_BYTES,
  MAX_VERIFICATION_FILES,
  toLinkedinUrl,
  VERIFICATION_ANSWER_DAYS,
  VERIFICATION_FILE_TYPES,
  verificationFilesPrefix,
} from 'common/space-verification'
import {IMPACT_PATH_CHOICES, type ImpactPath} from 'common/spaces'
import {ref, uploadBytes} from 'firebase/storage'
import {pickBy} from 'lodash'
import {nanoid} from 'nanoid'
import {useEffect, useRef, useState} from 'react'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Modal} from 'web/components/layout/modal'
import {Row} from 'web/components/layout/row'
import {ChoicesToggleGroup} from 'web/components/widgets/choices-toggle-group'
import {fieldCol, fieldHelp, fieldLabel, fieldTextarea} from 'web/components/widgets/form-field'
import {Input} from 'web/components/widgets/input'
import {useProfile} from 'web/hooks/use-profile'
import {useUser} from 'web/hooks/use-user'
import {api} from 'web/lib/api'
import {privateStorage} from 'web/lib/firebase/init'
import {useT} from 'web/lib/locale'

/**
 * The form a member of the Impact space sends to ask for the Verified badge (docs/spaces.md §5.2):
 * one path, and private proof of it: their LinkedIn profile, another link, or their donation
 * receipts.
 *
 * LinkedIn is the main way a request is checked, so the form pushes for it (Martin, 2026-12-09): it
 * has the first field, filled in from the member's own profile when they list one there, and a
 * request sent without it stops once on a question ("Send without your LinkedIn profile?") whose
 * main answer is to go back and add it ("Add my LinkedIn profile"; the quiet one is "Send without
 * it"). It stays optional: donors and volunteers may have none.
 *
 * Receipts go to the private bucket, under the member's own folder, and only when "Send" is pressed:
 * a form opened and abandoned leaves nothing behind. The API then gets the paths of the files, never
 * the files, and only moderators can read them from there.
 */
export function GetVerifiedModal(props: {
  open: boolean
  setOpen: (open: boolean) => void
  /** The member's paths in the space: the ones a proof can be about. */
  paths: ImpactPath[]
  onSent?: () => void
}) {
  const {open, setOpen, paths, onSent} = props
  const t = useT()
  const user = useUser()
  const profile = useProfile()
  const fileInput = useRef<HTMLInputElement>(null)
  const linkedinInput = useRef<HTMLInputElement>(null)

  const [path, setPath] = useState<ImpactPath | null>(paths.length === 1 ? paths[0] : null)
  const [linkedin, setLinkedin] = useState('')
  // Typed in, or cleared, by the member: from then on the field is theirs and is not filled in again.
  const [linkedinEdited, setLinkedinEdited] = useState(false)
  const [link, setLink] = useState('')
  // The question asked once before a request leaves without a LinkedIn profile.
  const [askingForLinkedin, setAskingForLinkedin] = useState(false)
  const [files, setFiles] = useState<File[]>([])
  const [income, setIncome] = useState('')
  const [note, setNote] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Only the paths the member has: a proof of a path they do not claim would verify nothing they
  // show. Someone with no path at all (it should not happen in this space) is offered the four.
  const choices = (
    paths.length
      ? pickBy(IMPACT_PATH_CHOICES, (value) => paths.includes(value))
      : IMPACT_PATH_CHOICES
  ) as Record<string, ImpactPath>

  // The LinkedIn profile the member already shows on their Compass profile, as a link.
  const [ownHandle] = getSocialLinkValues((profile?.links as Socials | null | undefined)?.linkedin)
  const ownLinkedin = ownHandle ? toLinkedinUrl(getSocialUrl('linkedin', ownHandle)) : null
  useEffect(() => {
    if (open && ownLinkedin && !linkedinEdited) setLinkedin(ownLinkedin)
  }, [open, ownLinkedin, linkedinEdited])
  const prefilled = !!ownLinkedin && linkedin === ownLinkedin && !linkedinEdited

  const valid = !!path && (linkedin.trim().length > 0 || link.trim().length > 0 || files.length > 0)
  // A LinkedIn address pasted into the other field counts, and is sent as the LinkedIn profile.
  const linkedinInOtherField = !linkedin.trim() && isLinkedinUrl(link)
  const hasLinkedin = isLinkedinUrl(linkedin) || linkedinInOtherField

  const focusLinkedin = () => {
    setAskingForLinkedin(false)
    // After the question has left the page, so the field is what scrolls into view.
    setTimeout(() => {
      linkedinInput.current?.scrollIntoView({block: 'center'})
      linkedinInput.current?.focus()
    })
  }

  /** "Send": stops on a LinkedIn field that is not a LinkedIn address, then once on an empty one. */
  const review = () => {
    setError(null)
    if (linkedin.trim() && !isLinkedinUrl(linkedin)) {
      setError(
        t(
          'spaces.verify.error_linkedin',
          'That is not a LinkedIn address. It looks like linkedin.com/in/your-name.',
        ),
      )
      linkedinInput.current?.focus()
      return
    }
    if (!hasLinkedin) return setAskingForLinkedin(true)
    void send()
  }

  const addFiles = (picked: File[]) => {
    setError(null)
    const accepted = picked.filter((file) => VERIFICATION_FILE_TYPES.includes(file.type))
    if (accepted.length < picked.length) {
      setError(t('spaces.verify.error_file_type', 'Receipts must be images or PDF files.'))
    } else if (accepted.some((file) => file.size > MAX_VERIFICATION_FILE_BYTES)) {
      setError(t('spaces.verify.error_file_size', 'Each file must be under 20 MB.'))
    }
    const next = [...files, ...accepted.filter((file) => file.size <= MAX_VERIFICATION_FILE_BYTES)]
    if (next.length > MAX_VERIFICATION_FILES) {
      setError(
        t('spaces.verify.error_file_count', 'You can send up to {count} files.', {
          count: MAX_VERIFICATION_FILES,
        }),
      )
    }
    setFiles(next.slice(0, MAX_VERIFICATION_FILES))
  }

  const send = async () => {
    if (!user || !path) return
    setSending(true)
    setError(null)
    try {
      const prefix = verificationFilesPrefix(user.id)
      const evidenceFiles = await Promise.all(
        files.map(async (file) => {
          // A random stem so two receipts with one name do not overwrite each other; the name is
          // kept after it because the moderator reads it.
          const storagePath = `${prefix}${nanoid(10)}-${safeFileName(file.name)}`
          await uploadBytes(ref(privateStorage, storagePath), file, {contentType: file.type})
          return storagePath
        }),
      )
      await api('request-space-verification', {
        space: 'impact',
        path,
        linkedinUrl: (linkedinInOtherField ? link : linkedin).trim() || undefined,
        evidenceUrl: linkedinInOtherField ? undefined : link.trim() || undefined,
        evidenceFiles,
        statedIncome: income.trim() || undefined,
        note: note.trim() || undefined,
      })
      setSent(true)
      setAskingForLinkedin(false)
      setLinkedin('')
      setLinkedinEdited(false)
      setLink('')
      setFiles([])
      setIncome('')
      setNote('')
      onSent?.()
    } catch (e) {
      setError(
        e instanceof APIError
          ? e.message
          : t('spaces.verify.error_generic', 'Could not send your request. Please try again.'),
      )
    } finally {
      setSending(false)
    }
  }

  const close = () => {
    setOpen(false)
    setAskingForLinkedin(false)
    // Only after a success, so a failed send does not discard what they filled in.
    if (sent) setSent(false)
  }

  return (
    <Modal
      open={open}
      setOpen={(o) => (o ? setOpen(true) : sending ? undefined : close())}
      size="lg"
    >
      <Col className="bg-surface max-h-[85dvh] gap-5 overflow-auto rounded-card p-6 sm:p-8">
        {sent ? (
          <Col className="items-center gap-3 py-6 text-center" role="status">
            <CheckCircleIcon className="text-accent-fg size-12" aria-hidden />
            <div className="text-fg text-lead font-semibold">
              {VERIFICATION_ANSWER_DAYS === 1
                ? t('spaces.verify.sent_one_day', 'Sent. We answer within a day.')
                : t('spaces.verify.sent', 'Sent. We answer within {days} days.', {
                    days: VERIFICATION_ANSWER_DAYS,
                  })}
            </div>
            <Button color="secondary" onClick={close} className="mt-2">
              {t('common.close', 'Close')}
            </Button>
          </Col>
        ) : (
          <>
            <Col className="gap-1">
              <h2 className="text-fg text-lead font-semibold">
                {t('spaces.verify.title', 'Get verified')}
              </h2>
              <p className="text-fg-muted text-small">
                {t(
                  'spaces.verify.intro.v2',
                  'Show us, in private, proof of what you do: your LinkedIn profile, another link, or your donation receipts for the last year. Our moderation team looks at it and deletes it once the decision is made.',
                )}
              </p>
            </Col>

            <Col className={fieldCol}>
              <span className={fieldLabel}>
                {t('spaces.verify.path', 'Which path does it show?')}
              </span>
              <ChoicesToggleGroup
                currentChoice={path}
                choicesMap={choices}
                setChoice={setPath}
                translationPrefix="spaces.path"
              />
            </Col>

            {/* First, and with the reason said: it is the main way a request is checked. */}
            <label className={`flex flex-col ${fieldCol}`}>
              <span className={fieldLabel}>
                {t('spaces.verify.linkedin', 'Your LinkedIn profile')}
              </span>
              <span className={fieldHelp}>
                {t(
                  'spaces.verify.linkedin_help',
                  'The main way we verify. If you have a profile, add it, whatever else you send.',
                )}
                {prefilled && (
                  <> {t('spaces.verify.linkedin_prefilled', 'Taken from your Compass profile.')}</>
                )}
              </span>
              <Input
                ref={linkedinInput}
                className="w-full"
                // Not `type="url"`: an address without `https://` is fine here.
                type="text"
                inputMode="url"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                placeholder={t('spaces.verify.linkedin_placeholder', 'linkedin.com/in/your-name')}
                value={linkedin}
                onChange={(e) => {
                  setLinkedinEdited(true)
                  setLinkedin(e.target.value)
                }}
                data-testid="verify-linkedin"
              />
            </label>

            <label className={`flex flex-col ${fieldCol}`}>
              <span className={fieldLabel}>{t('spaces.verify.other_link', 'Another link')}</span>
              <span className={fieldHelp}>
                {t(
                  'spaces.verify.other_link_help',
                  "A staff page, a pledge listing, an organisation's page that names you.",
                )}
              </span>
              <Input
                className="w-full"
                type="url"
                inputMode="url"
                placeholder="https://"
                value={link}
                onChange={(e) => setLink(e.target.value)}
              />
            </label>

            <Col className={fieldCol}>
              <span className={fieldLabel}>{t('spaces.verify.files', 'Or upload receipts')}</span>
              <span className={fieldHelp}>
                {t(
                  'spaces.verify.files_help',
                  'Images or PDF. You may black out everything except the name, the amounts and the dates.',
                )}
              </span>
              {files.length > 0 && (
                <Col className="border-line w-full border-t">
                  {files.map((file, i) => (
                    <Row
                      key={`${file.name}-${i}`}
                      className="border-line items-center justify-between gap-3 border-b py-2"
                    >
                      <span className="text-fg min-w-0 truncate text-small">{file.name}</span>
                      <button
                        type="button"
                        className="text-fg-muted hover:text-fg focus-visible:ring-focus rounded-full outline-hidden transition-colors duration-(--duration-fast) focus-visible:ring-2"
                        aria-label={t('spaces.verify.remove_file', 'Remove {name}', {
                          name: file.name,
                        })}
                        onClick={() => setFiles(files.filter((_, j) => j !== i))}
                      >
                        <XMarkIcon className="size-icon-sm" aria-hidden />
                      </button>
                    </Row>
                  ))}
                </Col>
              )}
              <Button
                color="secondary"
                size="sm"
                disabled={sending || files.length >= MAX_VERIFICATION_FILES}
                onClick={() => fileInput.current?.click()}
              >
                {t('spaces.verify.choose_files', 'Choose files')}
              </Button>
              <input
                ref={fileInput}
                type="file"
                multiple
                accept={['image/*', ...VERIFICATION_FILE_TYPES].join(',')}
                className="hidden"
                onChange={(e) => {
                  addFiles(Array.from(e.target.files ?? []))
                  // Cleared so picking the same file again after removing it still fires.
                  e.target.value = ''
                }}
              />
            </Col>

            <label className={`flex flex-col ${fieldCol}`}>
              <span className={fieldLabel}>
                {t('spaces.verify.income', 'Your income that year, if you are showing receipts')}
              </span>
              <Input
                className="w-full"
                value={income}
                maxLength={200}
                onChange={(e) => setIncome(e.target.value)}
              />
            </label>

            <label className={`flex flex-col ${fieldCol}`}>
              <span className={fieldLabel}>{t('spaces.verify.note', 'A line of context')}</span>
              <textarea
                className={fieldTextarea}
                value={note}
                maxLength={1000}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>

            {error && (
              <div className="text-danger-fg text-small" role="alert">
                {error}
              </div>
            )}

            {askingForLinkedin ? (
              // In the place of the buttons, not a second dialog over this one. The main answer
              // goes back to the field; sending without is the quiet one.
              <Col
                className="border-line gap-4 border-t pt-5"
                role="alert"
                data-testid="verify-linkedin-question"
              >
                {/* The question alone: why LinkedIn matters is said once, under its field. */}
                {/* A step under the dialog's title (Martin, 2026-12-09): at the title's size, as
                    `itemTitle`, it read as a second dialog. At the text's size and in the form's
                    face it is part of the form. A paragraph, since no heading style is this small. */}
                <p className="text-fg text-body font-semibold">
                  {t('spaces.verify.nudge.title', 'Send without your LinkedIn profile?')}
                </p>
                {/* On a phone the two labels do not fit on one line: a column, the main answer on
                    top, each button the width of the sheet. */}
                <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                  <Button
                    color="ghost"
                    className="w-full sm:w-auto"
                    onClick={send}
                    loading={sending}
                    disabled={sending}
                  >
                    {t('spaces.verify.nudge.send', 'Send without it')}
                  </Button>
                  <Button
                    color="primary"
                    className="w-full sm:w-auto"
                    onClick={focusLinkedin}
                    disabled={sending}
                  >
                    {t('spaces.verify.nudge.add', 'Add my LinkedIn profile')}
                  </Button>
                </div>
              </Col>
            ) : (
              <Row className="justify-end gap-3">
                <Button color="ghost" onClick={close} disabled={sending}>
                  {t('common.cancel', 'Cancel')}
                </Button>
                <Button
                  color={valid ? 'primary' : 'secondary'}
                  disabled={!valid}
                  loading={sending}
                  onClick={review}
                >
                  {t('spaces.verify.send', 'Send')}
                </Button>
              </Row>
            )}
          </>
        )}
      </Col>
    </Modal>
  )
}

/** A file name that is one path segment: no slashes, nothing but plain characters, not too long. */
const safeFileName = (name: string) =>
  name
    .replace(/[^A-Za-z0-9._-]+/g, '_')
    .replace(/^\.+/, '')
    .slice(-80) || 'file'
