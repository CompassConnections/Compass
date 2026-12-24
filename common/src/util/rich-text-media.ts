import {type JSONContent} from '@tiptap/core'
import {isOwnImageUrl} from 'common/util/image-url'

/**
 * The rich-text nodes a reader's browser fetches from the node's own `src`: `<img>` and `<video>`.
 * An embed (`iframe`) is stored too, but the read-only renderer does not draw it.
 */
const MEDIA_NODE_TYPES = ['image', 'video']

/** A table cell is kept when it is emptied, so the columns of its row stay where they were. */
const KEPT_WHEN_EMPTIED = ['tableCell', 'tableHeader']

/**
 * Whether the `src` of a picture or a video in rich text is a file we host (see
 * {@link isOwnImageUrl}: an object of our own Storage buckets, or `/images/` on our own site).
 * Anything that is not a string is not.
 */
export const isOwnMediaSrc = (src: unknown): src is string =>
  typeof src === 'string' && isOwnImageUrl(src)

const isNode = (node: unknown): node is JSONContent => !!node && typeof node === 'object'

/** A picture or a video whose file is not one of ours, or that names none. */
export const isForeignMedia = (node: JSONContent) =>
  MEDIA_NODE_TYPES.includes(node.type ?? '') && !isOwnMediaSrc(node.attrs?.src)

/**
 * The node without its foreign media: the same object when it holds none, undefined when nothing is
 * left of it.
 */
function withoutForeignMedia(node: JSONContent): JSONContent | undefined {
  if (!Array.isArray(node.content)) return node

  let changed = false
  const content = node.content.flatMap((child) => {
    if (!isNode(child)) return [child]
    const kept = isForeignMedia(child) ? undefined : withoutForeignMedia(child)
    if (kept !== child) changed = true
    return kept ? [kept] : []
  })
  if (!changed) return node
  // A block that held nothing else (the paragraph around an imported picture, a quote of one) goes
  // with it, where it would be left as an empty line.
  if (!content.length && node.content.length && !KEPT_WHEN_EMPTIED.includes(node.type ?? '')) {
    return undefined
  }
  return {...node, content}
}

/**
 * Rich text without the pictures and videos that are not hosted by us.
 *
 * A member's rich text (bio, message, comment, forum post) is rendered for whoever reads it. A
 * picture or a video pointing at the member's own server would have every reader's browser request
 * it: that hands over the reader's IP address and, in a message, the time they opened it. It is the
 * rule of profile photos ({@link isOwnImageUrl}), for the media inside rich text. The upload button
 * of the editor only ever writes files of ours, so nothing a member adds that way is touched.
 *
 * Such a node is taken out and the rest of the document is kept, at any depth. Applied where rich
 * text is written (`contentSchema`), where a stored message is read (`parseMessageObject`) and by
 * the profile import; the renderers of the web app refuse the same nodes with `isOwnMediaSrc`.
 *
 * Returns the same object when there is nothing to take out. Content stored as a plain string (old
 * rows) and an absent document are returned as they are.
 */
export function stripForeignMedia<T>(content: T): T {
  if (!isNode(content)) return content
  // A document that is itself a picture: nothing of it can be kept.
  if (isForeignMedia(content)) return {type: 'doc', content: []} as T
  return (withoutForeignMedia(content) ?? {...content, content: []}) as T
}
