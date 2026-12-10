import {getSchema, getTextSerializersFromSchema, JSONContent} from '@tiptap/core'
import {Image} from '@tiptap/extension-image'
import {Link} from '@tiptap/extension-link'
import {Mention} from '@tiptap/extension-mention'
import Table from '@tiptap/extension-table'
import TableCell from '@tiptap/extension-table-cell'
import TableHeader from '@tiptap/extension-table-header'
import TableRow from '@tiptap/extension-table-row'
import Underline from '@tiptap/extension-underline'
import {Node as ProseMirrorNode} from '@tiptap/pm/model'
import {StarterKit} from '@tiptap/starter-kit'
import {prefixLines} from 'common/md'
import {find} from 'linkifyjs'
import {uniq} from 'lodash'
import {compareTwoStrings} from 'string-similarity'

import Iframe from './tiptap-iframe'
import Video from './tiptap-video'

/** get first url in text. like "notion.so " -> "http://notion.so" "notion" -> null */
export function getUrl(text: string) {
  const results = find(text, 'url')
  return results.length ? results[0].href : null
}

export const beginsWith = (text: string, query: string) =>
  text.toLocaleLowerCase().startsWith(query.toLocaleLowerCase())

export const wordIn = (word: string, corpus: string) => {
  word = word.toLocaleLowerCase()
  corpus = corpus.toLocaleLowerCase()

  return corpus.includes(word) || compareTwoStrings(word, corpus) > 0.7
}

const checkAgainstQuery = (query: string, corpus: string) =>
  query.split(' ').every((word) => wordIn(word, corpus))

export const searchInAny = (query: string, ...fields: string[]) =>
  fields.some((field) => checkAgainstQuery(query, field))

/** @return user ids of all \@mentions */
export function parseMentions(data: JSONContent): string[] {
  const mentions = data.content?.flatMap(parseMentions) ?? [] //dfs
  if (data.type === 'mention' && data.attrs) {
    mentions.push(data.attrs.id as string)
  }
  return uniq(mentions)
}

export const extensions = [
  StarterKit,
  Link,
  Image.extend({renderText: () => '📷 Photo'}),
  Video.extend({renderText: () => '🎥 Video'}),
  Mention, // user @mention
  Iframe.extend({
    renderText: ({node}) => ('[embed]' + node.attrs.src ? `(${node.attrs.src})` : ''),
  }),
  Table.configure({resizable: false}),
  TableRow,
  TableCell,
  TableHeader,
  Underline,
]

const extensionSchema = getSchema(extensions)
const extensionSerializers = getTextSerializersFromSchema(extensionSchema)

/**
 * One node as plain text, by its structure. `getText` alone writes a separator in front of every
 * block however deeply it is nested and nothing else, so a quote was not marked and left four line
 * breaks behind it, and each list item had six and no bullet.
 *
 * The marks are the ones that still read right when a caller folds the text onto one line (a
 * notification's collapsed line, the inbox preview, a card): a quote sits in quotation marks, which
 * show where it ends, and a list item starts with a bullet or its number. Markdown's `>` and `-` do
 * not: see `jsonToMarkdown` for text that will be rendered as Markdown.
 */
function nodeToText(node: ProseMirrorNode, parent: ProseMirrorNode | null, index: number): string {
  const serializer = extensionSerializers[node.type.name]
  if (serializer) {
    // A picture, a video, an embed, a mention, a line break. Their serializers read the node alone.
    return parent ? serializer({node, pos: 0, parent, index, range: {from: 0, to: 0}}) : ''
  }
  if (node.isText) return node.text ?? ''

  const children: string[] = []
  node.forEach((child, _offset, i) => children.push(nodeToText(child, node, i)))
  // A paragraph, a heading, a code block: the text as written, without the line breaks typed
  // before it or the space left after it.
  if (node.inlineContent) return children.join('').replace(/^\n+|\s+$/g, '')

  // An empty block (a blank paragraph, a rule) is left out instead of adding blank lines.
  const blocks = (separator: string) => children.filter((child) => child.trim()).join(separator)

  switch (node.type.name) {
    case 'blockquote': {
      const quoted = blocks('\n')
      return quoted && `“${quoted}”`
    }
    case 'bulletList':
    case 'orderedList': {
      const start = Number(node.attrs.start ?? 1)
      return children
        .map((item, i) => {
          if (!item.trim()) return ''
          const marker = node.type.name === 'orderedList' ? `${start + i}. ` : '• '
          return prefixLines(item, marker, ' '.repeat(marker.length))
        })
        .filter(Boolean)
        .join('\n')
    }
    case 'listItem':
      return blocks('\n')
    case 'table':
      return blocks('\n')
    case 'tableRow':
      return blocks(' | ')
    case 'tableCell':
    case 'tableHeader':
      return blocks(' ').replace(/\n/g, ' ')
    default:
      return blocks('\n\n')
  }
}

export function richTextToString(text?: JSONContent) {
  if (!text) return ''
  try {
    const node = ProseMirrorNode.fromJSON(extensionSchema, text)
    return nodeToText(node, null, 0)
  } catch (e) {
    console.error('error parsing rich text', `"${text}":`, e)
    return ''
  }
}

/** Whitespace, and the characters that take no room at all (zero-width spaces and joiners, BOM). */
const INVISIBLE = /[\s\u200B-\u200D\u2060\uFEFF]/g

/**
 * Nodes that are nothing to read on their own: a line break, a rule, and the blocks that only hold
 * other nodes, when they hold none. Every other childless node is content: a picture, a video, an
 * embed, a mention.
 */
const BLANK_WITHOUT_CHILDREN = new Set([
  'hardBreak',
  'horizontalRule',
  'doc',
  'paragraph',
  'heading',
  'blockquote',
  'bulletList',
  'orderedList',
  'listItem',
  'codeBlock',
  'table',
  'tableRow',
  'tableCell',
  'tableHeader',
])

/**
 * Whether rich text has nothing for a reader to see: no document, an empty one, or one made only of
 * empty paragraphs, line breaks, spaces and invisible characters. A picture, a video, an embed or a
 * mention counts as content, text or not.
 *
 * A bio cleared in the editor is stored as a document with one empty paragraph, not as null, so
 * `profile.bio &&` is not this test: the profile page drew "About me" over an empty block.
 */
export function isRichTextEmpty(content: JSONContent | string | undefined | null): boolean {
  if (!content) return true
  if (typeof content === 'string') return !content.replace(INVISIBLE, '')
  if (content.type === 'text') return !(content.text ?? '').replace(INVISIBLE, '')
  if (Array.isArray(content.content)) return content.content.every(isRichTextEmpty)
  return !content.type || BLANK_WITHOUT_CHILDREN.has(content.type)
}

export function parseJsonContentToText(content: JSONContent | string | undefined | null) {
  if (!content) return ''
  return typeof content === 'string' ? content : richTextToString(content)
}

/**
 * Inverse of `parseJsonContentToText`: turns plain text into a minimal Tiptap document. Used when
 * an LLM hands us prose (e.g. a bio written from a voice transcript) that has to be stored in a
 * rich-text column.
 *
 * A blank line always starts a new paragraph, and single newlines inside such a block are hard
 * breaks. But when the text contains no blank line at all, single newlines are the only structure
 * on offer, so they are read as paragraph breaks instead — LLMs routinely separate paragraphs with
 * one `\n` however firmly the prompt asks for two, and the alternative is one giant paragraph.
 */
export function textToJSONContent(text: string): JSONContent {
  const separator = /\n\s*\n/.test(text) ? /\n\s*\n+/ : '\n'
  const paragraphs = text
    .split(separator)
    .map((block) => block.trim())
    .filter((block) => block.length > 0)

  return {
    type: 'doc',
    content: paragraphs.length
      ? paragraphs.map((block) => ({
          type: 'paragraph',
          // Single newlines inside a block are line breaks, not paragraph breaks.
          content: block
            .split('\n')
            .flatMap((line, i) => [
              ...(i > 0 ? [{type: 'hardBreak'}] : []),
              ...(line.trim() ? [{type: 'text', text: line.trim()}] : []),
            ]),
        }))
      : [{type: 'paragraph'}],
  }
}

/**
 * Appends one rich-text document to another, so a second pass adds to what is already written
 * instead of replacing it (e.g. recording a follow-up voice note to extend an existing bio).
 *
 * Each side is trimmed of its leading and trailing empty paragraphs first, so the join does not
 * accumulate blank space every time something is appended.
 */
export function concatJSONContent(
  first: JSONContent | null | undefined,
  second: JSONContent | null | undefined,
): JSONContent {
  const blocksOf = (doc: JSONContent | null | undefined) => {
    if (!doc) return []
    const cleaned = cleanDoc(doc)
    return Array.isArray(cleaned.content) ? cleaned.content : []
  }

  const content = [...blocksOf(first), ...blocksOf(second)]
  return {type: 'doc', content: content.length ? content : [{type: 'paragraph'}]}
}

export function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  return new Uint8Array([...rawData].map((c) => c.charCodeAt(0)))
}

export function cleanDoc(doc: JSONContent) {
  try {
    return _cleanDoc(doc)
  } catch (e) {
    console.error('error cleaning doc', doc, e)
    return doc
  }
}

function _cleanDoc(doc: JSONContent) {
  if (!doc || !Array.isArray(doc.content)) return doc

  let content = [...doc.content]

  // A run of two or more hardBreaks means a paragraph break. It is the only way to express one in
  // the desktop composer — Enter submits there (see comment-input's handleKeyDown), so Shift+Enter
  // twice is all you can type — whereas pasting text and pressing Enter on mobile both produce real
  // paragraphs. Splitting here makes all three sources agree, so they also render with the same
  // spacing. A lone hardBreak stays a line break; the breaks that caused a split are dropped.
  const splitOnDoubleHardBreaks = (node: JSONContent): JSONContent[] => {
    if (node.type !== 'paragraph' || !node.content) return [node]

    const blocks: JSONContent[][] = [[]]
    let i = 0
    while (i < node.content.length) {
      if (node.content[i].type !== 'hardBreak') {
        blocks[blocks.length - 1].push(node.content[i])
        i++
        continue
      }
      let end = i
      while (end < node.content.length && node.content[end].type === 'hardBreak') end++
      if (end - i >= 2) blocks.push([])
      else blocks[blocks.length - 1].push(node.content[i])
      i = end
    }

    return blocks.map((block) => ({...node, content: block}))
  }

  content = content.flatMap(splitOnDoubleHardBreaks)

  const isEmptyParagraph = (node: JSONContent) =>
    node.type === 'paragraph' && (!node.content || node.content.length === 0)

  // Remove empty paragraphs at the start
  while (content.length > 0 && isEmptyParagraph(content[0])) {
    content.shift()
  }

  // Remove empty paragraphs at the end
  while (content.length > 0 && isEmptyParagraph(content[content.length - 1])) {
    content.pop()
  }

  // Trim leading/trailing hardBreaks within first and last paragraphs
  const trimHardBreaks = (paragraph: JSONContent, start: boolean, end: boolean) => {
    if (!paragraph.content) return paragraph

    const nodes = [...paragraph.content]

    // Remove hardBreaks at the start
    while (start && nodes.length > 0 && nodes[0].type === 'hardBreak') {
      nodes.shift()
    }

    // Remove hardBreaks at the end
    while (end && nodes.length > 0 && nodes[nodes.length - 1].type === 'hardBreak') {
      nodes.pop()
    }

    return {...paragraph, content: nodes}
  }

  if (content.length > 0) {
    content[0] = trimHardBreaks(content[0], true, false)
    if (content.length > 1) {
      content[content.length - 1] = trimHardBreaks(content[content.length - 1], false, true)
    }
  }

  // Remove any now-empty paragraphs created by hardBreak trimming
  content = content.filter(
    (node) => !(node.type === 'paragraph' && (!node.content || node.content.length === 0)),
  )

  return {...doc, content}
}
