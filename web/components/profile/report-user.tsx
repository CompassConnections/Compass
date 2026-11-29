import {User} from 'common/user'
import {randomString} from 'common/util/random'
import {useState} from 'react'
import {toast} from 'react-hot-toast'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {SafetyLink} from 'web/components/safety-note'
import {Checkbox} from 'web/components/widgets/checkbox'
import {ExpandingInput} from 'web/components/widgets/expanding-input'
import {fieldCol, fieldHelp, fieldLabel} from 'web/components/widgets/form-field'
import {useSpaces} from 'web/hooks/use-spaces'
import {api} from 'web/lib/api'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

export const ReportUser = (props: {user: Pick<User, 'id'>; closeModal: () => void}) => {
  const {user, closeModal} = props
  const t = useT()
  const inSpaces = useSpaces().memberships.map((m) => m.space as string)
  // The first two are what members report most, and naming them is what makes the counts usable:
  // a pattern across reports is what gets an account removed, and "Other" hides the pattern.
  const reportTypes = [
    t('report.user.type.generic', 'Generic or copy-pasted first message'),
    t('report.user.type.looks', 'Commented on my looks'),
    t('report.user.type.spam', 'Spam'),
    t('report.user.type.inappropriate', 'Inappropriate or objectionable content'),
    t('report.user.type.violence', 'Violence or threats'),
    t('report.user.type.fraud', 'Fraudulent activity'),
    // Inside a space, the reason that is the space's own (docs/spaces.md §4, §5.1): offered to its
    // members. A moderator who upholds it removes the person from the space, not from Compass.
    ...(inSpaces.includes('vegan') ? [t('report.user.type.not_vegan', 'Is not vegan')] : []),
    ...(inSpaces.includes('impact')
      ? [t('report.user.type.not_in_space', 'Does not belong in this space')]
      : []),
    t('report.user.type.other', 'Other'),
  ]
  const [selectedReportTypes, setSelectedReportTypes] = useState<string[]>([])
  const [otherReportType, setOtherReportType] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [hasSubmitted, setHasSubmitted] = useState(false)
  const canSubmit = selectedReportTypes.length > 0 && otherReportType.length > 0 && !isSubmitting
  const reportUser = async () => {
    setIsSubmitting(true)
    await toast
      .promise(
        api('report', {
          contentType: 'user',
          contentId: randomString(16),
          contentOwnerId: user.id,
          description: 'Reasons: ' + [...selectedReportTypes, otherReportType].join(', '),
        }),
        {
          loading: t('report.user.toast.loading', 'Reporting...'),
          success: t('report.user.toast.success', 'Reported'),
          error: t('report.user.toast.error', 'Error reporting user'),
        },
      )
      .then(() => {
        setHasSubmitted(true)
      })
    setIsSubmitting(false)
  }

  return (
    <Col>
      {hasSubmitted ? (
        <Col className={'gap-2 text-small text-fg-muted'}>
          <span className="text-body font-medium text-fg">
            {t('report.user.thanks', 'Thank you for your report.')}
          </span>
          <span>
            {t('report.user.review_message', "We'll review the user and take action if necessary.")}
          </span>
          <span>
            {t(
              'report.user.action_note',
              'Reports like this are how most removals start. A person reads every one, and accounts that send generic openers or comment on looks are removed.',
            )}
          </span>
          {/* Someone who has just reported a user is, more often than not, in the middle of the thing
              the guide describes — so this points at the recovery steps, not at the top of the page. */}
          <span>
            {t(
              'report.user.safety_prefix',
              'If they asked you for money, for intimate photos, or to move off Compass, ',
            )}
            <SafetyLink section="gone-wrong" source="report user confirmation">
              {t('safety.link.what_to_do', 'here is what to do next')}
            </SafetyLink>
            {t('report.user.safety_suffix', '.')}
          </span>
          <Row className={'mt-2 justify-end'}>
            <Button onClick={closeModal}>{t('common.close', 'Close')}</Button>
          </Row>
        </Col>
      ) : (
        <>
          {/* One left edge for the question, the reasons, the details and the buttons. The reasons
              used to be indented and the text box pulled back out by a negative margin, so the form
              had three left edges in 300px. */}
          <p className="mb-3 text-fg">
            {t('report.user.prompt', 'What happened? Choose all that apply.')}
          </p>
          <Col className={'mb-4 gap-0.5'}>
            {reportTypes.map((reportType) => (
              <Checkbox
                key={reportType}
                label={reportType}
                className="px-0"
                checked={selectedReportTypes.includes(reportType)}
                toggle={(checked) => {
                  if (checked) {
                    setSelectedReportTypes([...selectedReportTypes, reportType])
                  } else {
                    setSelectedReportTypes(selectedReportTypes.filter((t) => t !== reportType))
                  }
                }}
              />
            ))}
          </Col>

          {/* A labelled field, not a placeholder doing a label's job: the details are required to
              send, and the placeholder that said so vanished with the first keystroke. */}
          <Col className={cn(fieldCol, 'mb-4')}>
            <label htmlFor="report-user-details" className={fieldLabel}>
              {t('report.user.details_label', 'Details')}
            </label>
            <span className={fieldHelp}>
              {t(
                'report.user.details_help.v2',
                'Add what a reviewer needs to know, and a link to the message or profile if you can.',
              )}
            </span>
            <ExpandingInput
              id="report-user-details"
              rows={2}
              className="w-full py-2 leading-relaxed!"
              value={otherReportType}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                setOtherReportType(e.target.value)
              }
            />
          </Col>
          {/* Says why the button is off. It was a grey pill with no reason given. On its own line:
              beside the buttons it pushed "Report user" onto a second row. */}
          {!canSubmit && !isSubmitting && (
            <p className="mb-2 text-right text-small text-fg-muted">
              {t('report.user.missing', 'Choose a reason and add details.')}
            </p>
          )}
          <Row className={'items-center justify-end gap-2'}>
            <Button color={'ghost'} onClick={closeModal}>
              {t('settings.action.cancel', 'Cancel')}
            </Button>
            <Button disabled={!canSubmit} color={'danger'} onClick={reportUser}>
              {t('report.user.submit', 'Report user')}
            </Button>
          </Row>
        </>
      )}
    </Col>
  )
}
