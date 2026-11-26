import {ArrowDownTrayIcon, ClipboardDocumentIcon} from '@heroicons/react/24/outline'
import {debug} from 'common/logger'
import {profileAudience} from 'common/profiles/visibility'
import {useState} from 'react'
import toast from 'react-hot-toast'
import {Button} from 'web/components/buttons/button'
import {buttonClass} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Modal} from 'web/components/layout/modal'
import {Row} from 'web/components/layout/row'
import {Checkbox} from 'web/components/widgets/checkbox'
import {ChoicesToggleGroup} from 'web/components/widgets/choices-toggle-group'
import {fieldHelp, fieldLabel, fieldTextarea} from 'web/components/widgets/form-field'
import {ShareProfileButton} from 'web/components/widgets/share-profile-button'
import {useChoicesContext} from 'web/hooks/use-choices'
import {useMeasurementSystem} from 'web/hooks/use-measurement-system'
import {useProfile} from 'web/hooks/use-profile'
import {useCompatibilityQuestionGroups} from 'web/hooks/use-questions'
import {useLocale, useT} from 'web/lib/locale'
import {buildProfileExport, ExportAudience} from 'web/lib/profile-export/model'
import {
  EXPORT_REASONS,
  ExportFormat,
  ExportReason,
  REASON_PLANS,
} from 'web/lib/profile-export/reasons'
import {runExport} from 'web/lib/profile-export/run'
import {track} from 'web/lib/service/analytics'
import {cn} from 'web/lib/util/cn'

/**
 * Export your own profile as a PDF, a Word file, Markdown, plain text, JSON, or onto the clipboard.
 *
 * It asks what the copy is for before anything else. A copy is out of date the day it is made, and
 * for two of the answers (sending the profile to someone, posting it somewhere) the share link does
 * the job better, so those get the share link first, with the export still one click away. The other
 * answers go straight to the export, with defaults that suit them. Nothing here blocks: see
 * `web/lib/profile-export/reasons.ts` and docs/profile-export.md.
 *
 * Mounted only while open, so the compatibility answers it needs are fetched when someone exports,
 * not on every visit to their own profile.
 */
export function ExportProfileModal(props: {
  open: boolean
  setOpen: (open: boolean) => void
  /** Skip the question when the caller already knows the answer (the delete-account dialog). */
  initialReason?: ExportReason
}) {
  const {open, setOpen, initialReason} = props
  return (
    <Modal open={open} setOpen={setOpen} size="md" compact>
      {open && <ExportProfileFlow initialReason={initialReason} close={() => setOpen(false)} />}
    </Modal>
  )
}

type Step = 'reason' | 'share' | 'export'

function ExportProfileFlow(props: {initialReason?: ExportReason; close: () => void}) {
  const {initialReason, close} = props
  const t = useT()
  const profile = useProfile()

  const [reason, setReason] = useState<ExportReason | null>(initialReason ?? null)
  const [otherText, setOtherText] = useState('')
  const [step, setStep] = useState<Step>(initialReason ? 'export' : 'reason')

  const chooseReason = (next: ExportReason) => {
    setReason(next)
    if (next === 'other') return // Asks for a few words first, see below.
    track('profile export reason', {reason: next})
    setStep(REASON_PLANS[next].preferShare ? 'share' : 'export')
  }

  if (!profile) {
    return (
      <Panel>
        <h2 className="font-heading text-title text-fg">
          {t('profile_export.no_profile.title', 'No profile to export yet')}
        </h2>
        <p className="text-small text-fg-muted">
          {t(
            'profile_export.no_profile.body',
            'Finish your profile first. Your account data is in Settings, under "Download all my data".',
          )}
        </p>
      </Panel>
    )
  }

  if (step === 'share' && reason) {
    return (
      <SharePrompt
        username={profile.user.username}
        onExportAnyway={() => {
          track('profile export share declined', {reason})
          setStep('export')
        }}
        onBack={() => setStep('reason')}
      />
    )
  }

  if (step === 'export' && reason) {
    return (
      <ExportOptions
        reason={reason}
        otherText={otherText}
        onBack={initialReason ? undefined : () => setStep('reason')}
        onDone={close}
      />
    )
  }

  return (
    <Panel>
      <Col className="gap-1.5">
        <h2 className="font-heading text-title text-fg">
          {t('profile_export.reason.title', 'What is the export for?')}
        </h2>
        <p className="text-small text-fg-muted">
          {t(
            'profile_export.reason.description',
            'Your answer decides what we suggest. You can export in any case.',
          )}
        </p>
      </Col>

      {reason === 'other' ? (
        // Replaces the list rather than opening under it, so the step stays one screen tall.
        <Col className="gap-3">
          <div className={fieldLabel}>
            <ReasonLabel reason="other" />
          </div>
          <textarea
            className={cn(fieldTextarea, 'min-h-24')}
            value={otherText}
            onChange={(e) => setOtherText(e.target.value)}
            placeholder={t('profile_export.reason.other_placeholder', 'What will you use it for?')}
            autoFocus
          />
          <Row className="items-center justify-between gap-2">
            <Button color="ghost" size="sm" onClick={() => setReason(null)}>
              {t('profile_export.back', 'Back')}
            </Button>
            <Button
              color="primary"
              onClick={() => {
                track('profile export reason', {reason: 'other', details: otherText.trim()})
                setStep('export')
              }}
            >
              {t('profile_export.continue', 'Continue')}
            </Button>
          </Row>
        </Col>
      ) : (
        // Rows between hairlines: the hairline sits on the square row, the rounded hover fill on the
        // button inside it, which reaches a little past the text on each side.
        <Col className="divide-line divide-y" data-testid="profile-export-reasons">
          {EXPORT_REASONS.map((key) => (
            <div key={key} className="py-0.5">
              <button
                type="button"
                onClick={() => chooseReason(key)}
                className={cn(
                  'text-body text-fg rounded-field -mx-2 w-[calc(100%+1rem)] px-2 py-2 text-left',
                  'hover:bg-surface-sunken transition-colors duration-(--duration-fast)',
                  'focus-visible:ring-focus outline-hidden focus-visible:ring-1',
                )}
              >
                <ReasonLabel reason={key} />
              </button>
            </div>
          ))}
        </Col>
      )}
    </Panel>
  )
}

function Panel(props: {children: React.ReactNode}) {
  return (
    <Col className="bg-surface text-fg gap-5 rounded-card p-6" data-testid="profile-export-modal">
      {props.children}
    </Col>
  )
}

function ReasonLabel(props: {reason: ExportReason}) {
  const t = useT()
  const labels: Record<ExportReason, string> = {
    leaving: t('profile_export.reasons.leaving', 'I’m deleting my account'),
    backup: t('profile_export.reasons.backup', 'To keep a copy for myself'),
    send_to_someone: t(
      'profile_export.reasons.send_to_someone',
      'To send it to someone (a friend, a date, a matchmaker)',
    ),
    post_elsewhere: t(
      'profile_export.reasons.post_elsewhere',
      'To post it elsewhere (social media, my website)',
    ),
    other_platform: t('profile_export.reasons.other_platform', 'To use it on another platform'),
    print: t('profile_export.reasons.print', 'To print it or bring it to an event'),
    feedback: t(
      'profile_export.reasons.feedback',
      'To get feedback on it or rework it (with a friend or an AI)',
    ),
    other: t('profile_export.reasons.other', 'Something else'),
  }
  return <>{labels[props.reason]}</>
}

function SharePrompt(props: {username: string; onExportAnyway: () => void; onBack: () => void}) {
  const {username, onExportAnyway, onBack} = props
  const t = useT()
  return (
    <Panel>
      <Col className="gap-1.5">
        <h2 className="font-heading text-title text-fg">
          {t('profile_export.share.title', 'A link works better for this')}
        </h2>
        <p className="text-small text-fg-muted">
          {t(
            'profile_export.share.body',
            'Your link always shows your latest profile, and your visibility settings still decide who sees what. A copy stays as it is today and keeps circulating after you change it.',
          )}
        </p>
      </Col>
      <Row className="flex-wrap items-center gap-2">
        <ShareProfileButton
          username={username}
          triggerClassName={cn(buttonClass('md', 'primary'), 'gap-1.5')}
          label={t('profile_export.share.button', 'Share my profile link')}
        />
        <Button color="quiet" onClick={onExportAnyway} data-testid="profile-export-anyway">
          {t('profile_export.share.export_anyway', 'Export a copy anyway')}
        </Button>
      </Row>
      <Row>
        <Button color="ghost" size="sm" onClick={onBack}>
          {t('profile_export.back', 'Back')}
        </Button>
      </Row>
    </Panel>
  )
}

function ExportOptions(props: {
  reason: ExportReason
  otherText: string
  onBack?: () => void
  onDone: () => void
}) {
  const {reason, otherText, onBack, onDone} = props
  const t = useT()
  const profile = useProfile()!
  const {locale} = useLocale()
  const {measurementSystem} = useMeasurementSystem()
  const choices = useChoicesContext()
  const {answers, compatibilityQuestions} = useCompatibilityQuestionGroups(profile.user.id)

  const plan = REASON_PLANS[reason]
  // A members-only profile seen "as everyone sees it" is a name and little else: start from what
  // members see instead.
  const defaultAudience: ExportAudience =
    plan.audience === 'public' && profileAudience(profile as any) !== 'public'
      ? 'member'
      : plan.audience

  const [format, setFormat] = useState<ExportFormat>(plan.format)
  const [audience, setAudience] = useState<ExportAudience>(defaultAudience)
  const [includePhotos, setIncludePhotos] = useState(true)
  const [includeAnswers, setIncludeAnswers] = useState(true)
  const [busy, setBusy] = useState(false)

  const formats: Record<string, ExportFormat> = {
    PDF: 'pdf',
    [t('profile_export.formats.docx', 'Word')]: 'docx',
    Markdown: 'md',
    [t('profile_export.formats.txt', 'Text')]: 'txt',
    JSON: 'json',
    [t('profile_export.formats.copy', 'Copy formatted')]: 'copy',
  }
  const formatHelp: Record<ExportFormat, string> = {
    pdf: t('profile_export.formats.pdf_help', 'To print, or to send as an attachment.'),
    docx: t(
      'profile_export.formats.docx_help',
      'Opens in Word or Pages. For Google Docs, upload it to Drive and open it with Google Docs.',
    ),
    md: t(
      'profile_export.formats.md_help',
      'Keeps headings and lists, for notes apps and editors such as Notion or Obsidian.',
    ),
    txt: t('profile_export.formats.txt_help', 'Plain text, to paste anywhere.'),
    json: t(
      'profile_export.formats.json_help',
      'Structured data, for another platform or app to read in.',
    ),
    copy: t(
      'profile_export.formats.copy_help',
      'Puts it on your clipboard with its headings, to paste into Google Docs, Word or an email.',
    ),
  }

  const audiences: Record<string, ExportAudience> = {
    [t('profile_export.audience.public', 'What everyone sees')]: 'public',
    [t('profile_export.audience.member', 'What members see')]: 'member',
    [t('profile_export.audience.everything', 'Everything')]: 'everything',
  }
  const audienceHelp: Record<ExportAudience, string> = {
    public: t(
      'profile_export.audience.public_help',
      'Only the fields you show to people who are not signed in.',
    ),
    member: t(
      'profile_export.audience.member_help',
      'The fields you show to signed-in members. Fields you keep for approved people or for yourself are left out.',
    ),
    everything: t(
      'profile_export.audience.everything_help',
      'Every field, including the ones only you can see. Mind who you send this one to.',
    ),
  }

  const notes: Record<NonNullable<typeof plan.note>, string> = {
    backup: t(
      'profile_export.notes.backup',
      'Your profile stays saved on Compass. For a copy of all your data (messages, answers, settings), use "Download all my data" in Settings.',
    ),
    other_platform: t(
      'profile_export.notes.other_platform',
      'Consider adding your Compass link to your profile there too, so people can find your up-to-date version.',
    ),
    feedback: t(
      'profile_export.notes.feedback',
      'When it is ready, paste the new version back into your profile so it stays the one people read.',
    ),
    print: t(
      'profile_export.notes.print',
      'The PDF ends with a QR code to your live profile, so a printout still leads to the latest version.',
    ),
  }

  const onExport = async () => {
    setBusy(true)
    try {
      const data = buildProfileExport({
        profile: profile as any,
        answers,
        questions: compatibilityQuestions,
        t,
        ctx: {measurementSystem, locale, choices},
        options: {audience, includePhotos, includeAnswers},
      })
      await runExport(format, data)
      track('profile export', {
        reason,
        format,
        audience,
        photos: includePhotos,
        answers: includeAnswers,
        ...(reason === 'other' && otherText.trim() ? {details: otherText.trim()} : {}),
      })
      toast.success(
        format === 'copy'
          ? t('profile_export.toast.copied', 'Profile copied. Paste it where you need it.')
          : t('profile_export.toast.downloaded', 'Your profile has been exported.'),
      )
      onDone()
    } catch (e) {
      debug('Profile export failed', e)
      toast.error(
        t('profile_export.toast.error', 'The export failed. Try again, or pick another format.'),
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <Panel>
      <Col className="gap-1.5">
        <h2 className="font-heading text-title text-fg">
          {t('profile_export.export.title', 'Export your profile')}
        </h2>
        {plan.note && <p className="text-small text-fg-muted">{notes[plan.note]}</p>}
      </Col>

      <Col className="gap-2">
        <div className={fieldLabel}>{t('profile_export.format_label', 'Format')}</div>
        <ChoicesToggleGroup
          currentChoice={format}
          choicesMap={formats}
          setChoice={(value) => value && setFormat(value)}
          allowDeselect={false}
        />
        <p className={fieldHelp}>{formatHelp[format]}</p>
      </Col>

      <Col className="gap-2">
        <div className={fieldLabel}>{t('profile_export.audience_label', 'What to include')}</div>
        <ChoicesToggleGroup
          currentChoice={audience}
          choicesMap={audiences}
          setChoice={(value) => value && setAudience(value)}
          allowDeselect={false}
        />
        <p className={fieldHelp}>{audienceHelp[audience]}</p>
        <Row className="-ml-2 flex-wrap gap-x-4">
          <Checkbox
            label={t('profile_export.include_photos', 'Photos')}
            checked={includePhotos}
            toggle={setIncludePhotos}
          />
          <Checkbox
            label={t('profile_export.include_answers', 'Compatibility answers')}
            checked={includeAnswers}
            toggle={setIncludeAnswers}
          />
        </Row>
      </Col>

      <Row className="items-center justify-between gap-2">
        {onBack ? (
          <Button color="ghost" size="sm" onClick={onBack} disabled={busy}>
            {t('profile_export.back', 'Back')}
          </Button>
        ) : (
          <span />
        )}
        <Button
          color="primary"
          onClick={onExport}
          loading={busy}
          disabled={busy}
          data-testid="profile-export-submit"
        >
          {format === 'copy' ? (
            <ClipboardDocumentIcon className="mr-2 size-icon-sm" aria-hidden />
          ) : (
            <ArrowDownTrayIcon className="mr-2 size-icon-sm" aria-hidden />
          )}
          {format === 'copy'
            ? t('profile_export.copy', 'Copy profile')
            : t('profile_export.download', 'Export profile')}
        </Button>
      </Row>
    </Panel>
  )
}
