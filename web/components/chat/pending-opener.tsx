import {Button} from 'web/components/buttons/button'
import {THREAD_STEP_BACK} from 'web/components/chat/chat-message'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {
  RuleCheckNote,
  useFirstMessageIssueText,
  useOpenerAbuseText,
} from 'web/components/moderation/first-message-issue'
import {OpenerReviewNote} from 'web/components/moderation/opener-review-note'
import {Content} from 'web/components/widgets/editor'
import {surface} from 'web/components/widgets/surface'
import {useT} from 'web/lib/locale'
import {PendingOpener} from 'web/lib/pending-openers'
import {cn} from 'web/lib/util/cn'

/**
 * The sender's own first message while the API is still checking it, or after it was refused.
 *
 * Same bubble shape as `ChatMessageItem` draws for the sender, so the message appears to have been
 * sent the moment the button was pressed; dimmed while the check runs, outlined when it comes back
 * refused with the reason under it. Not `ChatMessageItem` itself: that one offers edit, delete and
 * reactions on hover, none of which exist for a message that has no id yet.
 *
 * Two refusals, two tones. A message sent back to be rewritten is "Not sent yet" on the plain card
 * of the other first-message notices (`ProfileIncompleteNotice`): nothing went wrong, the sender has
 * a sentence to act on and a button to do it, and a red error card was their first experience of
 * writing to someone. A refusal that put the account on hold keeps "Not sent" in the danger role:
 * there is nothing to edit, and it must not read as something a second try fixes.
 *
 * A message a fixed rule sent back (`pending.issue`) gives the exact reason, what was found or
 * counted, and says under it that the code checked it and no AI did (`RuleCheckNote`). A message
 * the model review sent back (`pending.reviewed`) has the links to contest it under its sentence
 * (`OpenerReviewNote`). The line saying an AI judged it (`AiCheckNote`) is commented out below.
 */
export function PendingOpenerBubble(props: {
  pending: PendingOpener
  /** Put the refused text back in the composer so it can be fixed and resent. */
  onEdit: () => void
}) {
  const {pending, onEdit} = props
  const t = useT()
  const issueText = useFirstMessageIssueText()
  const refused = pending.status === 'rejected'
  // A fixed rule's refusal is worded here, in the member's language; the others bring their sentence.
  const abuseText = useOpenerAbuseText()
  const reason = pending.issue
    ? issueText(pending.issue)
    : pending.abuse
      ? abuseText(pending.abuse)
      : pending.reason
  const held = refused && !!pending.hold

  return (
    <Row className={cn('mt-2 flex-row-reverse items-end justify-start gap-1', THREAD_STEP_BACK)}>
      <Col className="items-end gap-1 sm:max-w-[calc(100vw-6rem)] md:max-w-[70%]">
        <div
          className={cn(
            // The shape of a sent bubble that starts a run (`message-bubble.tsx`): the chat radius,
            // square at the bottom on the sender's side. It was `rounded-media rounded-r-none`.
            // `max-w-160` is a sent bubble's own cap: without it this one was wider on a desktop than
            // the delivered message that replaces it.
            'max-w-160 rounded-field rounded-br-none px-3 py-2 transition-opacity',
            !refused
              ? 'bg-accent-soft opacity-60'
              : held
                ? 'bg-page ring-1 ring-danger/30'
                : 'bg-page ring-1 ring-line',
          )}
          data-testid="pending-opener"
        >
          <Content
            content={pending.content}
            size="sm"
            // The text of a sent bubble, 16px on 24px lines (`message-bubble.tsx`). At the 14px of
            // `sm` prose the message shrank when sent and grew back when delivered or edited again.
            className={cn('text-body!', 'leading-normal!', 'text-fg!')}
          />
        </div>
        {refused ? (
          <div
            // Both edges are rings, like the bubble's above: a border is drawn inside the box and a
            // ring outside it, which left the card 1px narrower than the bubble on each side.
            className={cn(
              'max-w-md p-3 text-left text-small',
              held
                ? 'rounded-card bg-danger-soft ring-1 ring-danger/30 dark:bg-danger-soft/30 dark:ring-danger/50'
                : surface,
            )}
            data-testid={held ? 'pending-opener-held' : 'pending-opener-sent-back'}
          >
            <p className={cn('font-semibold', held ? 'text-danger-fg' : 'text-fg')}>
              {held
                ? t('messages.pending.refused', 'Not sent')
                : t('messages.pending.not_yet', 'Not sent yet')}
            </p>
            {reason && <p className="mt-1 text-fg-muted">{reason}</p>}
            {pending.issue && <RuleCheckNote className="mt-2" />}
            {/*{pending.reviewed && !pending.hold && <AiCheckNote className="mt-2" />}*/}
            {pending.reviewed && !pending.hold && <OpenerReviewNote className="mt-2" />}
            {!pending.hold && (
              // The card's one action, so the shared button and not a fourth gold label under the
              // note's three links.
              <Button size="sm" onClick={onEdit} className="mt-3">
                {t('messages.pending.edit', 'Edit and try again')}
              </Button>
            )}
          </div>
        ) : (
          <span className="px-2 text-caption text-fg-subtle">
            {t(
              'messages.pending.checking',
              'Sending. First messages are checked before they are delivered.',
            )}
          </span>
        )}
      </Col>
    </Row>
  )
}
