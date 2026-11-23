import {ChatMessage} from 'common/chat-message'
import {Dispatch, SetStateAction} from 'react'
import {toast} from 'react-hot-toast'
import {ConfirmModal} from 'web/components/widgets/confirm-modal'
import {api} from 'web/lib/api'
import {useT} from 'web/lib/locale'

/** Asks before deleting one chat message, then deletes it and takes it out of the list on screen. */
export function DeleteMessageModal(props: {
  open: boolean
  setOpen: (open: boolean) => void
  messageId: number
  setMessages?: Dispatch<SetStateAction<ChatMessage[] | undefined>>
}) {
  const {open, setOpen, messageId, setMessages} = props
  const t = useT()

  // Runs from the confirmation dialog. It rethrows on failure so the dialog stays open.
  const handleDelete = async () => {
    try {
      await api('delete-message', {messageId})
      toast.success(t('messages.deleted', 'Message deleted'))
      setMessages?.((prevMessages) => {
        if (!prevMessages) return prevMessages
        return prevMessages.filter((m) => m.id !== messageId)
      })
    } catch (error) {
      toast.error(t('messages.delete_failed', 'Failed to delete message'))
      console.error(error)
      throw error
    }
  }

  return (
    <ConfirmModal
      open={open}
      setOpen={setOpen}
      title={t('messages.delete.title', 'Delete this message?')}
      confirmLabel={t('messages.delete.confirm', 'Delete')}
      tone="danger"
      onConfirm={handleDelete}
    >
      {t(
        'messages.delete.description',
        'It is removed for everyone in the conversation. This cannot be undone.',
      )}
    </ConfirmModal>
  )
}
