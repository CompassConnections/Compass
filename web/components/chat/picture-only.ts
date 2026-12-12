import type {JSONContent} from '@tiptap/core'
import {findLastIndex} from 'lodash'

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
 * bubble (with any media at its start or end shown outside it: `splitEdgeMedia`). Old messages stored as a
 * plain string are never media-only.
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

/**
 * A chat message of text that starts or ends on pictures or videos, cut in three: `before`, the images
 * and videos ahead of the first node that is neither media nor a blank paragraph, `text`, the document
 * from that node to the last such one, and `after`, the images and videos that follow it. Each list is
 * in order and either may be empty, not both: `null` when there is nothing to cut.
 *
 * The bubble then holds the text alone and the media at either end sit above or under it with no
 * bubble (`MessagePictures`), as if they were the previous or the next message, while it stays one
 * message (one menu, one timestamp). Blank paragraphs among those media are dropped, and since the text
 * part starts and ends on a real node, the ones next to them too: the bubble has no empty line at
 * either end.
 *
 * Media between two paragraphs stay in `text`, in the bubble. A message of media only is not cut
 * (`mediaOnlyNodes` takes it), nor is one stored as a plain string.
 */
export function splitEdgeMedia(
  content: JSONContent | string | null | undefined,
): {before: JSONContent[]; text: JSONContent; after: JSONContent[]} | null {
  if (!content || typeof content === 'string') return null
  const nodes = content.content ?? []
  const firstText = nodes.findIndex(isText)
  // No text at all: empty, blank, or media only.
  if (firstText === -1) return null
  const lastText = findLastIndex(nodes, isText)
  const before = nodes.slice(0, firstText).filter(isMedia)
  const after = nodes.slice(lastText + 1).filter(isMedia)
  if (!before.length && !after.length) return null
  return {before, text: {...content, content: nodes.slice(firstText, lastText + 1)}, after}
}

const isMedia = (node: JSONContent) => node.type === 'image' || node.type === 'video'
/** Anything a bubble has to hold: not a picture, a video or a blank paragraph. */
const isText = (node: JSONContent) => !isMedia(node) && !isBlankParagraph(node)
