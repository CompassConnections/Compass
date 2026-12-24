import {Editor, Extension} from '@tiptap/core'
import toast from 'react-hot-toast'
import {useMutation} from 'web/hooks/use-mutation'
import {useT} from 'web/lib/locale'
import {uploadEachFile, uploadFailureMessage} from 'web/lib/upload-files'

export const Upload = Extension.create({
  name: 'upload',

  addStorage: () => ({mutation: {}}),
})

export const useUploadMutation = (editor: Editor | null, folder?: string) => {
  const t = useT()

  return useMutation(
    (files: File[]) =>
      // Uploads land under the signed-in member's own uid, and `folder` only ever names a subfolder
      // of it — the caller cannot choose whose folder it writes to. This used to send the literal
      // 'default', which put every editor image in one shared folder that the old storage rules let
      // any signed-in member overwrite.
      //
      // Each file on its own (`uploadEachFile`): one that is refused (over 20 MB, a format we do not
      // take) is named in a toast below, and the others are still inserted.
      uploadEachFile(files, folder),
    {
      onSuccess({uploaded, failures}) {
        // Always a string to the toast, never the rejection itself: see `uploadFailureMessage`.
        for (const failure of failures) {
          toast.error(
            uploadFailureMessage(
              failure,
              t,
              t('editor.upload_failed', 'Could not upload that file. Please try again.'),
            ),
          )
        }
        const uploads = uploaded.map(({file, url}) => ({
          src: url,
          isVideo: file.type.startsWith('video'),
        }))
        if (!editor || !uploads.length) return
        // Built as one node list and inserted in a single step. Chaining `setImage` per upload
        // inserts each one at the current selection, which lands after the previous node's
        // paragraph — that's what kept putting a blank line between images. Here the nodes are
        // adjacent siblings by construction, which is what the editor styles lay out two per line.
        // Videos still get a paragraph after each: two side by side leaves neither watchable.
        const nodes = uploads.flatMap(({src, isVideo}) =>
          isVideo
            ? [{type: 'video', attrs: {src}}, {type: 'paragraph'}]
            : [{type: 'image', attrs: {src}}],
        )
        editor.chain().focus().insertContent(nodes).run()

        // Inserting mid-text already leaves the rest of the paragraph behind the batch; only add one
        // when the media ends the document, so there's somewhere to keep typing. Appending
        // unconditionally is what leaves a stray blank line at the end.
        const {doc} = editor.state
        if (doc.lastChild?.type.name !== 'paragraph') {
          editor.chain().insertContentAt(doc.content.size, {type: 'paragraph'}).focus('end').run()
        }
      },
      onError(error: unknown) {
        // Never the rejection itself. react-hot-toast renders what it is given as a React child, and
        // an error object there throws "Objects are not valid as a React child" out of the toaster
        // and takes the page down through the error boundary — which is what a Firebase Storage
        // `retry-limit-exceeded` used to do here.
        toast.error(
          error instanceof Error && error.message
            ? error.message
            : t('editor.upload_failed', 'Could not upload that file. Please try again.'),
        )
      },
    },
  )
}

export type UploadMutation = ReturnType<typeof useUploadMutation>
