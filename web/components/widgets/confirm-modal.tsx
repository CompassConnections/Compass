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
 */
export function ConfirmModal(props: {
  open: boolean
  setOpen: (open: boolean) => void
  title: ReactNode
  children?: ReactNode
  confirmLabel: string
  /** Defaults to "Cancel". */
  cancelLabel?: string
  tone?: 'default' | 'danger'
  onConfirm: () => void | Promise<unknown>
}) {
  const {open, setOpen, title, children, confirmLabel, cancelLabel, tone = 'default'} = props
  const t = useT()
  const [busy, setBusy] = useState(false)

  const confirm = async () => {
    setBusy(true)
    try {
      await props.onConfirm()
      setOpen(false)
    } catch {
      // The caller reports the failure; the dialog stays for another try.
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} setOpen={busy ? undefined : setOpen} size="sm" compact>
      <Col className="bg-surface text-fg gap-5 rounded-card p-6" data-testid="confirm-modal">
        <Col className="gap-1.5">
          <h2 className="font-heading text-title text-fg">{title}</h2>
          {children && <div className="text-small text-fg-muted">{children}</div>}
        </Col>
        <Row className="justify-end gap-2">
          <Button color="ghost" onClick={() => setOpen(false)} disabled={busy}>
            {cancelLabel ?? t('common.cancel', 'Cancel')}
          </Button>
          <Button
            color={tone === 'danger' ? 'danger' : 'primary'}
            onClick={confirm}
            loading={busy}
            disabled={busy}
            data-testid="confirm-modal-confirm"
          >
            {confirmLabel}
          </Button>
        </Row>
      </Col>
    </Modal>
  )
}
