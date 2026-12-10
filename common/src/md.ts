import type {JSONContent} from '@tiptap/core'

/** Puts `first` before the first line of a block of text and `rest` before each line after it. */
export const prefixLines = (text: string, first: string, rest: string) =>
  text
    .split('\n')
    .map((line, i) => (i ? rest : first) + line)
    .join('\n')

/** A text node with its marks. The marks go around the words, not the spaces beside them. */
function textToMarkdown(node: JSONContent): string {
  const [, lead, core, trail] = (node.text || '').match(/^(\s*)([\s\S]*?)(\s*)$/) ?? []
  if (!core) return node.text || ''
  let text = core

  for (const mark of node.marks ?? []) {
    switch (mark.type) {
      case 'bold':
        text = `**${text}**`
        break
      case 'italic':
        text = `*${text}*`
        break
      case 'strike':
        text = `~~${text}~~`
        break
      case 'code':
        text = `\`${text}\``
        break
      case 'link':
        text = `[${text}](${mark.attrs?.href ?? ''})`
        break
    }
  }

  return lead + text + trail
}

/**
 * Rich text as Markdown, for a reader that renders it (Discord). Blocks are a blank line apart, a
 * list item is on its own line under its own marker (`-`, or its number in a numbered list) with
 * what it holds indented under it, and every line of a quote starts with `> `, the blank ones too:
 * Discord ends a quote at the first line that does not.
 *
 * For text that is shown as it is (a notification, a preview), see `richTextToString`.
 */
export function jsonToMarkdown(node: JSONContent): string {
  if (!node) return ''

  // Text node
  if (node.type === 'text') return textToMarkdown(node)
  if (node.type === 'hardBreak') return `  \n`
  if (node.type === 'mention') return `@${node.attrs?.label ?? node.attrs?.id ?? ''}`

  // Non-text nodes: recursively process children
  const children = (node.content || []).map(jsonToMarkdown)
  const inline = () => children.join('')
  // An empty block (a blank paragraph) is left out instead of adding blank lines.
  const blocks = (separator: string) => children.filter((child) => child.trim()).join(separator)

  switch (node.type) {
    case 'paragraph':
      return inline()
    case 'heading': {
      const level = node.attrs?.level || 1
      return `${'#'.repeat(level)} ${inline()}`
    }
    case 'bulletList':
    case 'orderedList': {
      const start = Number(node.attrs?.start ?? 1)
      return children
        .map((item, i) => {
          if (!item.trim()) return ''
          const marker = node.type === 'orderedList' ? `${start + i}. ` : '- '
          return prefixLines(item, marker, ' '.repeat(marker.length))
        })
        .filter(Boolean)
        .join('\n')
    }
    case 'listItem':
      return blocks('\n')
    case 'blockquote': {
      const quoted = blocks('\n\n')
      return quoted && prefixLines(quoted, '> ', '> ')
    }
    case 'codeBlock':
      return `\`\`\`\n${inline()}\n\`\`\``
    case 'horizontalRule':
      return `---`
    default:
      return blocks('\n\n')
  }
}

// function extractTextFromJsonb(bio: JSONContent): string {
//   try {
//     const texts: string[] = []
//     const visit = (node: any) => {
//       if (!node) return
//       if (Array.isArray(node)) {
//         for (const item of node) visit(item)
//         return
//       }
//       if (typeof node === 'object') {
//         for (const [k, v] of Object.entries(node)) {
//           if (k === 'text' && typeof v === 'string') texts.push(v)
//           else visit(v as any)
//         }
//       }
//     }
//     visit(bio)
//     // Remove extra whitespace and join
//     return texts.map((t) => t.trim()).filter(Boolean).join(' ')
//   } catch {
//     return ''
//   }
// }
