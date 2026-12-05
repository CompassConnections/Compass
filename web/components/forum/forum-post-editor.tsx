import {type JSONContent} from '@tiptap/core'
import {APIError} from 'common/api/utils'
import {MAX_FORUM_REPLY_LENGTH, MAX_FORUM_THREAD_LENGTH, MAX_FORUM_TITLE_LENGTH} from 'common/forum'
import {useState} from 'react'
import toast from 'react-hot-toast'
import {Button} from 'web/components/buttons/button'
import {linkifyUrls} from 'web/components/editor/autolink'
import {useEditorIsEmpty} from 'web/components/forum/use-editor-is-empty'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {TextEditor, useTextEditor} from 'web/components/widgets/editor'
import {fieldLabel} from 'web/components/widgets/form-field'
import {Input} from 'web/components/widgets/input'
import {api} from 'web/lib/api'
import {useT} from 'web/lib/locale'

/**
 * Editing a thread (its title and body) or a reply, in place. No draft autosave: restoring a stale
 * draft over the text being corrected would be the opposite of helpful. The post is then marked as
 * edited (docs/forum.md §3).
 */
export function ForumPostEditor(
  props: {
    content: JSONContent
    onDone: () => void
    onSaved: () => void
  } & ({kind: 'thread'; id: number; title: string} | {kind: 'reply'; id: number}),
) {
  const {content, onDone, onSaved} = props
  const t = useT()
  const [title, setTitle] = useState(props.kind === 'thread' ? props.title : '')
  const [saving, setSaving] = useState(false)
  const editor = useTextEditor({
    max: props.kind === 'reply' ? MAX_FORUM_REPLY_LENGTH : MAX_FORUM_THREAD_LENGTH,
    defaultValue: content,
  })
  const isEmpty = useEditorIsEmpty(editor)
  const canSave = !isEmpty && (props.kind === 'reply' || !!title.trim()) && !saving

  const save = async () => {
    if (!editor || !canSave) return
    setSaving(true)
    linkifyUrls(editor)
    try {
      if (props.kind === 'thread') {
        await api('edit-forum-thread', {
          id: props.id,
          title: title.trim(),
          content: editor.getJSON(),
        })
      } else {
        await api('edit-forum-reply', {id: props.id, content: editor.getJSON()})
      }
      onSaved()
    } catch (e) {
      toast.error(
        e instanceof APIError ? e.message : t('forum.edit.error', 'Could not save the edit.'),
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <Col className="gap-3">
      {props.kind === 'thread' && (
        <Col className="gap-1.5">
          <label htmlFor={`forum-edit-title-${props.id}`} className={fieldLabel}>
            {t('forum.form.title_label', 'Title')}
          </label>
          <Input
            id={`forum-edit-title-${props.id}`}
            value={title}
            maxLength={MAX_FORUM_TITLE_LENGTH}
            className="w-full"
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setTitle(e.target.value)}
          />
        </Col>
      )}
      <TextEditor editor={editor} />
      <Row className="justify-end gap-2">
        <Button size="sm" color="ghost" onClick={onDone} disabled={saving}>
          {t('forum.form.cancel', 'Cancel')}
        </Button>
        <Button size="sm" color="primary" onClick={save} loading={saving} disabled={!canSave}>
          {t('forum.edit.save', 'Save changes')}
        </Button>
      </Row>
    </Col>
  )
}
