import {type Profile} from 'common/profiles/profile'
import {saysCovidConscious, saysVegan} from 'common/spaces'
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
import {useAPIGetter} from 'web/hooks/use-api-getter'
import {useSpaces} from 'web/hooks/use-spaces'
import {api} from 'web/lib/api'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

export const ReportUser = (props: {
  user: Pick<User, 'id' | 'username'>
  /**
   * The reported member's profile as this reader receives it, where the caller already holds it (the
   * profile page). Without it the form asks for it when it needs it: see `reportedSaysVegan`.
   */
  profile?: Pick<Profile, 'diet' | 'spaces'>
  closeModal: () => void
  /**
   * The 1:1 conversation the form was opened from, and the message when it was opened from one.
   * Offers to attach the conversation for an administrator to read (docs/reported-conversations.md).
   * Left out from a profile and from a group conversation.
   */
  conversation?: {channelId: number; messageId?: number}
}) => {
  const {user, closeModal, conversation} = props
  const t = useT()
  const inSpaces = useSpaces().memberships.map((m) => m.space as string)
  // "Is not vegan" is about a member who says they are vegan: vegan ticked in the diet this reader is
  // shown, or a member of the Vegan space (`saysVegan`). It used to be offered to every member of
  // the space about anyone, also about someone who never said they were vegan. The profile is asked
  // for only when the reason could be offered and the caller did not pass it; beside a conversation
  // it is the request the profile panel has already made. Until it answers the reason is left out.
  const inVeganSpace = inSpaces.includes('vegan')
  // The same in the Covid-conscious space, about a member who says they are covid-conscious: its
  // tick as this reader is shown it, or membership of the space (docs/covid-conscious-space.md §6).
  const inCovidSpace = inSpaces.includes('covid-conscious')
  const {data: reported} = useAPIGetter(
    'get-profile',
    (inVeganSpace || inCovidSpace) && !props.profile ? {username: user.username} : undefined,
  )
  const reportedSaysVegan = saysVegan(props.profile ?? reported?.profile)
  const reportedSaysCovidConscious = saysCovidConscious(props.profile ?? reported?.profile)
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
    ...(inVeganSpace && reportedSaysVegan ? [t('report.user.type.not_vegan', 'Is not vegan')] : []),
    ...(inCovidSpace && reportedSaysCovidConscious
      ? [t('report.user.type.not_covid_conscious', 'Is not covid-conscious')]
      : []),
    ...(inSpaces.includes('impact')
      ? [t('report.user.type.not_in_space', 'Does not belong in this space')]
      : []),
    t('report.user.type.other', 'Other'),
  ]
  const [selectedReportTypes, setSelectedReportTypes] = useState<string[]>([])
  const [otherReportType, setOtherReportType] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  // On by default: without the conversation, a report from inside one cannot be checked.
  const [includeConversation, setIncludeConversation] = useState(true)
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
          ...(conversation && includeConversation
            ? {channelId: conversation.channelId, messageId: conversation.messageId}
            : {}),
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
                // The shared checkbox keeps its label on one line. Here it may wrap: the longest
                // French reason is wider than the form on a phone once the dialog scrolls, and the
                // form then scrolled sideways too.
                className="px-0 [&_span]:whitespace-normal"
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

          {/* Above the details, not under them: the buttons below are pinned and the last field is
              the one that scrolls under them, and this statement has to be on screen before anyone
              presses "Report user". An empty text box can sit under the fold; its label stays. */}
          {/* A statement of what happens, not a request for consent: the reporter is a party to the
              conversation and is choosing to show it. Unticked, the line under it says what the
              report is worth without it, so the choice is an informed one. */}
          {conversation && (
            <Col className={cn(fieldCol, 'mb-4')}>
              <Checkbox
                label={t('report.user.conversation.label', 'Include this conversation')}
                className="px-0 [&_span]:whitespace-normal"
                checked={includeConversation}
                toggle={setIncludeConversation}
              />
              <span className={fieldHelp}>
                {includeConversation
                  ? t(
                      'report.user.conversation.help',
                      'A Compass administrator will read this conversation, your messages and theirs, to check your report. Nobody else sees it.',
                    )
                  : t(
                      'report.user.conversation.without',
                      'Without the conversation, this report is counted but cannot lead to a removal on its own.',
                    )}
              </span>
              {includeConversation && conversation.messageId !== undefined && (
                <span className={fieldHelp}>
                  {t(
                    'report.user.conversation.anchor',
                    'The message you chose is marked for the administrator.',
                  )}
                </span>
              )}
            </Col>
          )}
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
          {/* The hint and the buttons stay at the bottom of the dialog while the fields scroll under
              them. With the conversation block the form is taller than a phone's dialog (and, in
              French, than a laptop's), and the buttons had scrolled out of sight. A sticky bar stops
              at the bottom of the dialog's content, above the dialog's own bottom padding, where the
              fields would show again beneath it. So the bar reaches down over that padding: both
              dialogs that hold this form end with 24px (`pb-6`), which the offset, the negative
              margin and the padding here match. The fade above it softens the line of text the
              bar's edge would otherwise cut in half; at the end of the scroll it lies over the gap
              under the last field and shows nothing. */}
          <div className="bg-surface sticky -bottom-6 -mb-6 pt-2 pb-6">
            <div
              className="from-surface pointer-events-none absolute inset-x-0 bottom-full h-4 bg-linear-to-t to-transparent"
              aria-hidden
            />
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
          </div>
        </>
      )}
    </Col>
  )
}
