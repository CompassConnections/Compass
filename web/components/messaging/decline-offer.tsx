import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {StatedMismatchList} from 'web/components/messaging/stated-mismatches'
import {surface} from 'web/components/widgets/surface'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * Under a first message the member has not answered yet (docs/closed-conversations.md,
 * docs/reply-rates.md §4 B1): two ways to answer, one of them a short, kind no. Above the composer,
 * which stays where it is; "Reply" only puts the cursor in it.
 */
export function DeclineOffer(props: {
  /** The sender's first name. */
  name: string
  /** The model review approved the message in 'enforce' mode (stored per opener). */
  reviewPassed: boolean
  /** The sender ticked "Tell {name} a short "no" is a fine answer"; null when their app did not say. */
  shortNoWelcome: boolean | null | undefined
  /**
   * Where the sender's profile and the reader's differ on what each stated, as sentences
   * (`useStatedMismatchLines`). Empty when they agree, or when the profiles are not known yet.
   */
  mismatchLines?: string[]
  onReply: () => void
  onDecline: () => void
  className?: string
}) {
  const {name, reviewPassed, shortNoWelcome, mismatchLines, onReply, onDecline, className} = props
  const t = useT()

  return (
    <Col
      // `mx-px`: the composer under it sits in a `p-px` box, so the card takes the same left and right
      // edges, and the 1px ring has room in a column that clips.
      className={cn(surface, 'p-4 mx-px mb-2 gap-3', className)}
      data-testid="decline-offer"
    >
      {/* First: it is what the reader asked for, and it bears on the answer the buttons below give. */}
      {!!mismatchLines?.length && (
        <Col className="gap-1.5" data-testid="decline-offer-mismatches">
          <p className="text-small text-fg-muted">
            {t(
              'stated_mismatch.recipient.intro',
              'Your profiles differ on what you are each looking for:',
            )}
          </p>
          <StatedMismatchList lines={mismatchLines} />
        </Col>
      )}
      <Col className="gap-1 text-small">
        {reviewPassed && (
          <p className="text-fg-muted">
            {t(
              'messages.decline.checks_passed',
              'This message passed our first-message checks: it was written for you and looks genuine.',
            )}
          </p>
        )}
        <p className="text-fg">
          {shortNoWelcome
            ? t(
                'messages.decline.sender_welcomes_no',
                '{name} says a short "no" is a fine answer.',
                {
                  name,
                },
              )
            : // The general line. To be replaced by the survey's figure ("N% of members here would
              // rather get a short no than no answer") once docs/reply-rates.md §3 has run; until
              // then it claims nothing about what members prefer. One key, so the swap is one edit.
              t('messages.decline.general_no_ok', 'On Compass, a short "no" is a fine answer.')}
        </p>
      </Col>
      <Row className="gap-2 flex-wrap">
        <Button size="sm" color="primary" onClick={onReply}>
          {t('messages.decline.reply', 'Reply')}
        </Button>
        <Button size="sm" color="secondary" onClick={onDecline} data-testid="decline-not-for-me">
          {t('messages.decline.not_for_me', 'Not for me')}
        </Button>
      </Row>
      {/* `fg-muted` at `text-small`: this is the line that says the conversation closes, so it is not
          the faintest text in the block. */}
      <p className="text-fg-muted text-small">
        {t(
          'messages.decline.explain',
          `"Not for me" opens a short, kind no you can edit. Sending it closes the conversation.`,
        )}
      </p>
    </Col>
  )
}
