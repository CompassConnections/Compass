import type {JSONContent} from '@tiptap/core'

/**
 * A paragraph that shows nothing: no content at all, or only line breaks and spaces. The composer
 * leaves an empty one after a picture so there is somewhere to keep typing (`upload-extension`), and
 * `cleanDoc` trims it on send, but older messages still carry it.
 */
export function isBlankParagraph(node: JSONContent): boolean {
  if (node.type !== 'paragraph') return false
  return (node.content ?? []).every(
    (child) => child.type === 'hardBreak' || (child.type === 'text' && !child.text?.trim()),
  )
}

/**
 * The pictures and videos of a chat message that holds nothing else, or `null` when it holds
 * anything more.
 *
 * Media-only means at least one image or video and every top-level node an image, a video or a blank
 * paragraph (`isBlankParagraph`). One word of text, a list or anything else keeps the message in its
 * bubble. Old messages stored as a plain string are never media-only.
 *
 * Images and videos are block nodes in the editor schema (the tiptap Image extension, not inline), so
 * they sit at the top level of the document, never inside a paragraph. An upload puts an empty
 * paragraph after each video (`upload-extension`), which is why a blank one may sit anywhere.
 */
export function mediaOnlyNodes(
  content: JSONContent | string | null | undefined,
): JSONContent[] | null {
  if (!content || typeof content === 'string') return null
  const nodes = content.content ?? []
  const media = nodes.filter(isMedia)
  if (!media.length) return null
  return nodes.every((node) => isMedia(node) || isBlankParagraph(node)) ? media : null
}

const isMedia = (node: JSONContent) => node.type === 'image' || node.type === 'video'
