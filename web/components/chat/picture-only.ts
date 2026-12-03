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
 * bubble (with any media at its end shown under it: `splitTrailingMedia`). Old messages stored as a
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
 * A chat message of text that ends on pictures or videos, cut in two: `text`, the document up to the
 * last node that is neither media nor a blank paragraph, and `media`, the images and videos after it,
 * in order. `null` when there is nothing to cut.
 *
 * The bubble then holds the text alone and the trailing media sit under it with no bubble
 * (`MessagePictures`), as if they were the next message, while it stays one message (one menu, one
 * timestamp). Blank paragraphs between and after those media are dropped, and since the text part ends
 * on its last real node, the ones before them too: the bubble has no empty line at its end.
 *
 * Media anywhere else stay in `text`, in the bubble: between two paragraphs, or at the start of a
 * message that goes on with text. A message of media only is not cut (`mediaOnlyNodes` takes it), nor
 * is one stored as a plain string.
 */
export function splitTrailingMedia(
  content: JSONContent | string | null | undefined,
): {text: JSONContent; media: JSONContent[]} | null {
  if (!content || typeof content === 'string') return null
  const nodes = content.content ?? []
  const lastText = findLastIndex(nodes, (node) => !isMedia(node) && !isBlankParagraph(node))
  // No text at all: empty, blank, or media only.
  if (lastText === -1) return null
  const media = nodes.slice(lastText + 1).filter(isMedia)
  if (!media.length) return null
  return {text: {...content, content: nodes.slice(0, lastText + 1)}, media}
}

const isMedia = (node: JSONContent) => node.type === 'image' || node.type === 'video'
