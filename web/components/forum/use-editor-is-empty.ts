import {type Editor} from '@tiptap/react'
import {useEffect, useState} from 'react'

/**
 * Whether the editor holds nothing yet. `useTextEditor` does not re-render on each keystroke, so the
 * value is read from the editor's own updates, as `useEditorIsEmpty` does on `/vote`.
 */
export function useEditorIsEmpty(editor: Editor | null) {
  const [isEmpty, setIsEmpty] = useState(true)

  useEffect(() => {
    if (!editor) {
      setIsEmpty(true)
      return
    }
    const update = () => setIsEmpty(editor.isEmpty)
    update()
    editor.on('update', update)
    return () => {
      editor.off('update', update)
    }
  }, [editor])

  return isEmpty
}
