import {XMarkIcon} from '@heroicons/react/24/solid'
import {type JSONContent} from '@tiptap/core'
import {Editor, useEditorState} from '@tiptap/react'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {fieldHelp} from 'web/components/widgets/form-field'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

type T = ReturnType<typeof useT>

/**
 * The ready-made answer, in the reader's own language. It gives no reason: "not a fit" is the whole
 * of it, and a member who wants to say more writes it themselves (docs/reply-rates.md §4 B1).
 *
 * One answer, not a choice of wordings. There were three ("Thank you", "Brief", "Warm"), as chips
 * under the composer, and they said the same thing at three lengths: a decision to make before a
 * message meant to cost one tap, with nothing to decide. The one thing that does differ is whether
 * the answer may thank the sender "for reading my profile so closely": only a first message that
 * passed the review (`reviewPassed`, stored per opener) is known to have done so, and thanking for
 * it otherwise would put an untrue sentence in the member's mouth.
 */
export const declineTemplateText = (t: T, reviewPassed: boolean, name: string) =>
  // Warm by three small things, none of them a reason or an opening: it greets the sender by name,
  // it owns the decision ("I don't feel", where "we are not a fit" read as a verdict on the pair),
  // and it ends on a wish. "Unfortunately" is as far as the regret goes: no compliment, no "another
  // time", no apology, which each read as a door left open when the conversation is about to close
  // on them.
  reviewPassed
    ? t(
        'messages.decline.template.thanks',
        "Hi {name}, thank you for writing, and for reading my profile so carefully. I appreciate it. I don't feel we're the right match, unfortunately. I hope you find what you're looking for here.",
        {name},
      )
    : t(
        'messages.decline.template.brief',
        "Hi {name}, thank you for writing to me. I don't feel we're the right match, unfortunately. I hope you find what you're looking for here.",
        {name},
      )

/**
 * What "Not for me" puts in the composer: the ready-made answer, with the cursor after it. It opened
 * on an empty first line at first, meant for a sentence of the member's own; with nothing to say what
 * the gap was for, it read as a fault in the draft.
 */
export const declineDraftDoc = (text: string): JSONContent => ({
  type: 'doc',
  content: [{type: 'paragraph', content: [{type: 'text', text}]}],
})

/**
 * Under the composer while a decline is being written: what sending does, a way back, and the send
 * button, which says what it does.
 */
export function DeclineDraft(props: {
  name: string
  editor: Editor | null
  onCancel: () => void
  onSend: () => void
  sending: boolean
}) {
  const {name, editor, onCancel, onSend, sending} = props
  const t = useT()
  const text = useEditorState({editor, selector: ({editor}) => editor?.getText() ?? ''}) ?? ''
  // Empty text cannot be sent.
  const canSend = !!text.trim()

  return (
    <Col className="gap-2 px-2 pb-2 pt-1" data-testid="decline-draft">
      {/* Help text, not a caption: it says what the button under it does, so it is not quieter than
          the safety tip above the composer. `px-2.5` puts it on the composer's text edge, where the
          offer's lines were a moment ago, and `max-w-lg` keeps the line a readable length. */}
      <p className={cn(fieldHelp, 'max-w-lg px-2.5')}>
        {/* What the empty first line was for, said in words. */}
        {t('messages.decline.add_your_own', 'Add a line of your own if you like.')}{' '}
        {t(
          'messages.decline.sending_closes',
          "Sending this closes the conversation. {name} can read your answer but can't write to you again. You can reopen it.",
          {name},
        )}
      </p>
      <Row className="items-center justify-end gap-2">
        <Button
          size="sm"
          color="ghost"
          onClick={onCancel}
          className="gap-1"
          data-testid="decline-cancel"
        >
          <XMarkIcon className="size-icon-xs" aria-hidden="true" />
          {t('messages.decline.cancel', 'Cancel')}
        </Button>
        <Button
          size="sm"
          color="primary"
          onClick={onSend}
          loading={sending}
          disabled={!canSend || sending}
          data-testid="decline-send"
        >
          {t('messages.decline.send', 'Send and close')}
        </Button>
      </Row>
    </Col>
  )
}
