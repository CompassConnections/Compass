import {APIError} from 'common/api/utils'
import {MAX_FORUM_REPLY_LENGTH} from 'common/forum'
import {useState} from 'react'
import toast from 'react-hot-toast'
import {Button} from 'web/components/buttons/button'
import {linkifyUrls} from 'web/components/editor/autolink'
import {useEditorIsEmpty} from 'web/components/forum/use-editor-is-empty'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {TextEditor, useTextEditor} from 'web/components/widgets/editor'
import {api} from 'web/lib/api'
import {useT} from 'web/lib/locale'
import {safeLocalStorage} from 'web/lib/util/local'

/**
 * The reply box at the end of a thread. Its text is saved as a draft per thread, and it is its own
 * component, so a live refetch of the thread above it never touches what is being typed.
 */
export function ForumReplyInput(props: {threadId: number; onPosted: (id: number) => void}) {
  const {threadId, onPosted} = props
  const t = useT()
  const key = `forum-reply ${threadId}`
  const editor = useTextEditor({
    key,
    max: MAX_FORUM_REPLY_LENGTH,
    placeholder: t('forum.reply.placeholder', 'Write a reply'),
  })
  const isEmpty = useEditorIsEmpty(editor)
  const [sending, setSending] = useState(false)

  const send = async () => {
    if (!editor || isEmpty || sending) return
    setSending(true)
    linkifyUrls(editor)
    try {
      const {id} = await api('create-forum-reply', {threadId, content: editor.getJSON()})
      editor.commands.clearContent(true)
      safeLocalStorage?.removeItem(`text ${key}`)
      onPosted(id)
    } catch (e) {
      toast.error(
        e instanceof APIError ? e.message : t('forum.reply.error', 'Could not post the reply.'),
      )
    } finally {
      setSending(false)
    }
  }

  return (
    <Col className="gap-2">
      {/* Not a <label>: the editor is a contenteditable div, so a label would point at nothing. */}
      <p className="text-small font-medium text-fg">{t('forum.reply.label', 'Your reply')}</p>
      <TextEditor editor={editor} />
      <Row className="justify-end">
        <Button size="sm" color="primary" onClick={send} loading={sending} disabled={isEmpty}>
          {t('forum.reply.submit', 'Post reply')}
        </Button>
      </Row>
    </Col>
  )
}
