import {XMarkIcon} from '@heroicons/react/24/outline'
import {CheckCircleIcon} from '@heroicons/react/24/solid'
import {APIError} from 'common/api/utils'
import {
  MAX_VERIFICATION_FILE_BYTES,
  MAX_VERIFICATION_FILES,
  VERIFICATION_ANSWER_DAYS,
  VERIFICATION_FILE_TYPES,
  verificationFilesPrefix,
} from 'common/space-verification'
import {IMPACT_PATH_CHOICES, type ImpactPath} from 'common/spaces'
import {ref, uploadBytes} from 'firebase/storage'
import {pickBy} from 'lodash'
import {nanoid} from 'nanoid'
import {useRef, useState} from 'react'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Modal} from 'web/components/layout/modal'
import {Row} from 'web/components/layout/row'
import {ChoicesToggleGroup} from 'web/components/widgets/choices-toggle-group'
import {fieldCol, fieldHelp, fieldLabel, fieldTextarea} from 'web/components/widgets/form-field'
import {Input} from 'web/components/widgets/input'
import {useUser} from 'web/hooks/use-user'
import {api} from 'web/lib/api'
import {privateStorage} from 'web/lib/firebase/init'
import {useT} from 'web/lib/locale'

/**
 * The form a member of the Impact space sends to ask for the Verified badge (docs/spaces.md §5.2):
 * one path, and one private proof of it, a link or their donation receipts.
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
  const fileInput = useRef<HTMLInputElement>(null)

  const [path, setPath] = useState<ImpactPath | null>(paths.length === 1 ? paths[0] : null)
  const [link, setLink] = useState('')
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

  const valid = !!path && (link.trim().length > 0 || files.length > 0)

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
        evidenceUrl: link.trim() || undefined,
        evidenceFiles,
        statedIncome: income.trim() || undefined,
        note: note.trim() || undefined,
      })
      setSent(true)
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
                  'spaces.verify.intro',
                  'Show us, in private, one proof of what you do: a link, or your donation receipts for the last year. Our moderation team will look at it and delete it once the decision is made.',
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

            <label className={`flex flex-col ${fieldCol}`}>
              <span className={fieldLabel}>{t('spaces.verify.link', 'A link')}</span>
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

            <Row className="justify-end gap-3">
              <Button color="ghost" onClick={close} disabled={sending}>
                {t('common.cancel', 'Cancel')}
              </Button>
              <Button
                color={valid ? 'primary' : 'secondary'}
                disabled={!valid}
                loading={sending}
                onClick={send}
              >
                {t('spaces.verify.send', 'Send')}
              </Button>
            </Row>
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
