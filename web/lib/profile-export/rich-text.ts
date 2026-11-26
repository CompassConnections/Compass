import {JSONContent} from '@tiptap/core'

/**
 * The bio as a handful of plain blocks, so every export format can render it without a rich-text
 * engine: Markdown, HTML, Word and PDF each walk this list rather than the Tiptap document.
 *
 * Only what the bio editor can produce is kept apart: headings, paragraphs, lists, quotes, and bold,
 * italic and links inside them. Anything else (an embedded image, a table) is reduced to its text, or
 * dropped when it has none.
 */

export type Run = {
  text: string
  bold?: boolean
  italic?: boolean
  href?: string
}

export type Block =
  | {type: 'heading'; level: number; runs: Run[]}
  | {type: 'paragraph'; runs: Run[]}
  | {type: 'quote'; runs: Run[]}
  | {type: 'list'; ordered: boolean; items: Run[][]}

function runsOf(node: JSONContent | undefined): Run[] {
  if (!node) return []
  if (node.type === 'text') {
    const marks = node.marks ?? []
    const link = marks.find((m) => m.type === 'link')
    return [
      {
        text: node.text ?? '',
        bold: marks.some((m) => m.type === 'bold') || undefined,
        italic: marks.some((m) => m.type === 'italic') || undefined,
        href: (link?.attrs?.href as string | undefined) ?? undefined,
      },
    ]
  }
  if (node.type === 'hardBreak') return [{text: '\n'}]
  if (node.type === 'mention') return [{text: `@${node.attrs?.label ?? node.attrs?.id ?? ''}`}]
  // Paragraphs nested in a list item or a quote: one line each.
  const children = node.content ?? []
  return children.flatMap((child, i) => {
    const runs = runsOf(child)
    const isBlock = child.type === 'paragraph' || child.type === 'heading'
    return isBlock && i < children.length - 1 ? [...runs, {text: '\n'}] : runs
  })
}

const hasText = (runs: Run[]) => runs.some((r) => r.text.trim().length > 0)

export function richTextToBlocks(doc: JSONContent | string | null | undefined): Block[] {
  if (!doc) return []
  if (typeof doc === 'string') {
    return doc
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean)
      .map((text) => ({type: 'paragraph' as const, runs: [{text}]}))
  }

  const blocks: Block[] = []
  for (const node of doc.content ?? []) {
    switch (node.type) {
      case 'heading': {
        const runs = runsOf(node)
        if (hasText(runs)) blocks.push({type: 'heading', level: node.attrs?.level ?? 2, runs})
        break
      }
      case 'blockquote': {
        const runs = runsOf(node)
        if (hasText(runs)) blocks.push({type: 'quote', runs})
        break
      }
      case 'bulletList':
      case 'orderedList': {
        const items = (node.content ?? []).map(runsOf).filter(hasText)
        if (items.length) blocks.push({type: 'list', ordered: node.type === 'orderedList', items})
        break
      }
      default: {
        const runs = runsOf(node)
        if (hasText(runs)) blocks.push({type: 'paragraph', runs})
      }
    }
  }
  return blocks
}

export const runsToText = (runs: Run[]) => runs.map((r) => r.text).join('')

export function blocksToText(blocks: Block[]): string {
  return blocks
    .map((block) =>
      block.type === 'list'
        ? block.items
            .map((item, i) => `${block.ordered ? `${i + 1}.` : '-'} ${runsToText(item)}`)
            .join('\n')
        : runsToText(block.runs),
    )
    .join('\n\n')
}
