import {ReactNode, useState} from 'react'
import {Button} from 'web/components/buttons/button'
import {Col} from 'web/components/layout/col'
import {Modal} from 'web/components/layout/modal'
import {Row} from 'web/components/layout/row'
import {useT} from 'web/lib/locale'

/**
 * The one "are you sure?" dialog.
 *
 * For an action that cannot be taken back, or is costly to: leaving a conversation, deleting a
 * message or a saved search, cancelling an event. It replaces the browser's `confirm()`, which is a
 * system box in a system font that names the site's address, cannot say what the button will do
 * ("OK"), and blocks the page while it is up.
 *
 * How to word it (docs/ui-guidelines.md §5):
 *  - `title` is the question, naming the thing: "Leave this conversation?", not "Are you sure?".
 *  - `children` say what happens next and whether it can be undone. One or two sentences.
 *  - `confirmLabel` repeats the verb of the title ("Leave", "Delete"), never "OK" or "Yes".
 *
 * `tone="danger"` is for destroying something; the confirm button turns red. Leave it off for an
 * action that is merely consequential.
 *
 * `onConfirm` may be async. The confirm button shows a spinner until it settles; the dialog closes
 * when it resolves and stays open when it throws, so the caller's error toast is read with the
 * dialog still there for another try.
 *
 * `dismissible={false}` is for a choice between two things that both do something, where neither
 * is "never mind" (restore a draft, or discard it): the dialog has no close button and ignores
 * Escape and a click beside it, since those would have to mean one of the two. The second button
 * then calls `onCancel`, and the caller closes the dialog through `open`.
 */
export function ConfirmModal(
  props: {
    open: boolean
    title: ReactNode
    children?: ReactNode
    confirmLabel: string
    /** Defaults to "Cancel". */
    cancelLabel?: string
    tone?: 'default' | 'danger'
    onConfirm: () => void | Promise<unknown>
    /** On the panel; the buttons get it with `-confirm` and `-cancel`. Defaults to `confirm-modal`. */
    testId?: string
  } & (
    | {dismissible?: true; setOpen: (open: boolean) => void; onCancel?: never}
    | {dismissible: false; onCancel: () => void; setOpen?: never}
  ),
) {
  const {open, title, children, confirmLabel, cancelLabel, tone = 'default'} = props
  const {testId = 'confirm-modal'} = props
  const t = useT()
  const [busy, setBusy] = useState(false)

  const close = () => props.setOpen?.(false)
  const cancel = () => (props.dismissible === false ? props.onCancel() : close())

  const confirm = async () => {
    setBusy(true)
    try {
      await props.onConfirm()
      close()
    } catch {
      // The caller reports the failure; the dialog stays for another try.
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} setOpen={busy ? undefined : props.setOpen} size="sm" compact>
      <Col className="bg-surface text-fg gap-5 rounded-card p-6" data-testid={testId}>
        <Col className="gap-1.5">
          <h2 className="font-heading text-title text-fg">{title}</h2>
          {children && <div className="text-small text-fg-muted">{children}</div>}
        </Col>
        <Row className="justify-end gap-2">
          <Button color="ghost" onClick={cancel} disabled={busy} data-testid={`${testId}-cancel`}>
            {cancelLabel ?? t('common.cancel', 'Cancel')}
          </Button>
          <Button
            color={tone === 'danger' ? 'danger' : 'primary'}
            onClick={confirm}
            loading={busy}
            disabled={busy}
            data-testid={`${testId}-confirm`}
          >
            {confirmLabel}
          </Button>
        </Row>
      </Col>
    </Modal>
  )
}
