import toast from 'react-hot-toast'
import {ConfirmModal} from 'web/components/widgets/confirm-modal'
import {api} from 'web/lib/api'
import {useT} from 'web/lib/locale'

/**
 * The question asked before a member closes a 1:1 conversation or leaves a group, and the request
 * that does it. One dialog for the two places that offer it: the conversation's menu and the menu of
 * its row in the inbox.
 *
 * In a 1:1 conversation leaving is closing it (docs/closed-conversations.md): the other member can
 * no longer write, and the thread stays readable under Closed conversations, where it can be
 * reopened. Leaving a group is not taken back, hence the danger tone there only.
 *
 * `onLeft` runs once the server has it, with the dialog still up and its button still spinning:
 * refetch what the page draws from, or leave the page.
 */
export function LeaveChatModal(props: {
  channelId: number
  /** The member and exactly one other, whatever their status. */
  isOneOnOne: boolean
  /** The other member's first name, in a 1:1 conversation. */
  otherFirstName: string
  open: boolean
  setOpen: (open: boolean) => void
  onLeft?: () => void | Promise<unknown>
}) {
  const {channelId, isOneOnOne, otherFirstName, open, setOpen, onLeft} = props
  const t = useT()

  return isOneOnOne ? (
    <ConfirmModal
      open={open}
      setOpen={setOpen}
      title={t('messages.close.title', 'Close this conversation?')}
      confirmLabel={t('messages.close.confirm', 'Close')}
      onConfirm={async () => {
        try {
          await api('leave-private-user-message-channel', {
            channelId: channelId,
          })
        } catch (e) {
          toast.error(t('messages.close.error', "Couldn't close the conversation."))
          throw e
        }
        await onLeft?.()
      }}
    >
      {t(
        'messages.close.description',
        "{name} won't be able to write to you again. The conversation moves to Closed conversations, where you can read it and reopen it.",
        {name: otherFirstName},
      )}
    </ConfirmModal>
  ) : (
    <ConfirmModal
      open={open}
      setOpen={setOpen}
      title={t('messages.leave.title', 'Leave this conversation?')}
      confirmLabel={t('messages.leave.confirm', 'Leave')}
      tone="danger"
      onConfirm={async () => {
        try {
          await api('leave-private-user-message-channel', {
            channelId: channelId,
          })
        } catch (e) {
          toast.error(t('messages.leave.error', 'Failed to leave the conversation'))
          throw e
        }
        await onLeft?.()
      }}
    >
      {t(
        'messages.leave.description',
        'It disappears from your inbox and you stop receiving its messages. The other members see that you left.',
      )}
    </ConfirmModal>
  )
}
