import {Fragment, Node as PMNode, Slice} from '@tiptap/pm/model'
import {isForeignMedia} from 'common/util/rich-text-media'

import {openDepth} from './paste-limit'

/** The fragment without the pictures and videos hosted elsewhere, and whether any was taken out. */
const withoutForeignMedia = (fragment: Fragment): {content: Fragment; changed: boolean} => {
  const kept: PMNode[] = []
  let changed = false

  fragment.forEach((node) => {
    if (isForeignMedia({type: node.type.name, attrs: node.attrs})) {
      changed = true
      return
    }
    if (node.isLeaf || node.isText) {
      kept.push(node)
      return
    }
    const inner = withoutForeignMedia(node.content)
    if (!inner.changed) {
      kept.push(node)
      return
    }
    changed = true
    // A block may not be left empty (a quote, a table cell): it gets back the least it must hold,
    // an empty paragraph. One that cannot be completed goes with its picture.
    const filled = inner.content.childCount
      ? node.copy(inner.content)
      : node.type.createAndFill(node.attrs, undefined, node.marks)
    if (filled) kept.push(filled)
  })

  return {content: Fragment.fromArray(kept), changed}
}

/**
 * A pasted slice without the pictures and videos that are not hosted by us.
 *
 * The clipboard of a web page holds its HTML, and the default parser turns every `<img src>` of it
 * into an image node that still points at that page's server. Saved, it would have every reader of
 * the text request the picture from there (`stripForeignMedia` in `common/util/rich-text-media`), so
 * the API takes such a node out when the text is written. Taking it out of the paste already keeps
 * the editor showing what will be saved, where the picture would otherwise vanish on save. The text,
 * the links and the formatting of the paste are kept.
 *
 * A picture copied as a file (a screenshot, "Copy image") never gets here: `handlePaste` uploads it.
 */
export const dropForeignMedia = (slice: Slice): Slice => {
  const {content, changed} = withoutForeignMedia(slice.content)
  if (!changed) return slice
  if (!content.childCount) return Slice.empty

  // As in `truncateSlice`: the levels the open depths referred to may be gone.
  return new Slice(
    content,
    Math.min(slice.openStart, openDepth(content, 'start')),
    Math.min(slice.openEnd, openDepth(content, 'end')),
  )
}
