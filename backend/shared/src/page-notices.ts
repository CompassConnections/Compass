import {JSONContent} from '@tiptap/core'

// A page can answer 200 and still not be the page: a site that dislikes the reader's browser, wants
// JavaScript, suspects a robot or wants a login says so in a line of text, where a person would have
// seen the content. Nothing fails, so an import took that line for what its author wrote: a Google
// Doc opened by its "/view" link came back as one paragraph, "This browser version is no longer
// supported. Please upgrade to a supported browser.", and that was the bio.
//
// The lines are recognised here and taken out of the page before the model or the bio see it. The
// caller decides what to do when little else is left (docs/profile-import.md).

/** What the site was telling our reader. The name is what a report carries, never the page's text. */
export type PageNoticeKind =
  | 'unsupported browser'
  | 'JavaScript required'
  | 'robot check'
  | 'sign-in wall'

/**
 * English only: the reader asks for English (`Accept-Language`), and these are sentences about the
 * reader, written by the site. Kept narrow, since a match removes a line from somebody's profile.
 */
const PAGE_NOTICES: {kind: PageNoticeKind; pattern: RegExp}[] = [
  {
    kind: 'unsupported browser',
    pattern:
      /\bbrowser( version)?\b[^.!?]{0,60}\b(no longer supported|not supported|isn['’]t supported|unsupported|out of date|outdated)\b|\bunsupported browser\b|\b(upgrade|update|switch) to a (supported|newer|modern|different)\b[^.!?]{0,20}\bbrowser\b|\b(upgrade|update) your browser\b/i,
  },
  {
    kind: 'JavaScript required',
    pattern:
      /\b(enable|turn on|activate)\b[^.!?]{0,30}\bjavascript\b|\bjavascript\b[^.!?]{0,30}\b(disabled|turned off|must be enabled|needs to be enabled|is required|not enabled)\b|\brequires javascript\b/i,
  },
  {
    kind: 'robot check',
    pattern:
      /\bverify(ing)? (that )?you('re| are) (a )?(human|not a (ro)?bot)\b|\bchecking your browser\b|\bunusual traffic\b|\bare you a robot\b|\bcomplete the (captcha|security check)\b/i,
  },
  {
    kind: 'sign-in wall',
    pattern:
      /\b(sign|log) ?in to (continue|view|see|read|access)\b|\byou need (access|permission)\b/i,
  },
]

/**
 * A notice is a line or two. Anything longer that happens to hold one of the phrases is somebody
 * writing about browsers, which is theirs to write.
 */
const MAX_NOTICE_LENGTH = 200

const textOf = (node: JSONContent): string =>
  (node.text ?? '') + (node.content ?? []).map(textOf).join('')

/** Which notice a block of text is, if it is one. */
export function pageNoticeKind(text: string): PageNoticeKind | null {
  const trimmed = text.trim()
  if (!trimmed || trimmed.length > MAX_NOTICE_LENGTH) return null
  return PAGE_NOTICES.find(({pattern}) => pattern.test(trimmed))?.kind ?? null
}

/**
 * The page without the blocks that are notices, and the kinds that were found. A block here is what
 * holds the text itself: a paragraph, a heading, a table cell. A list item, a list or a quote left
 * with nothing in it goes too.
 */
export function dropPageNotices(page: JSONContent): {
  content: JSONContent
  notices: PageNoticeKind[]
} {
  const notices = new Set<PageNoticeKind>()

  const clean = (node: JSONContent): JSONContent | null => {
    const children = node.content
    if (!children?.length) return node

    const kept: JSONContent[] = []
    for (const child of children) {
      // Text, a line break, a picture: not a block, so never a notice by itself.
      if (!child.content) {
        kept.push(child)
        continue
      }
      // Only a block that holds the text itself is weighed. A quote or a list is not: a short one
      // with a notice and a line of the author's would go whole, the author's line with it.
      const holdsText = child.content.every((inner) => !inner.content)
      const kind = holdsText ? pageNoticeKind(textOf(child)) : null
      if (kind) {
        notices.add(kind)
        continue
      }
      const cleaned = clean(child)
      if (cleaned) kept.push(cleaned)
    }

    if (kept.length === children.length && kept.every((child, i) => child === children[i])) {
      return node
    }
    return kept.length ? {...node, content: kept} : null
  }

  // Not every caller has a page: a test's parser can hand back nothing.
  if (!page?.content) return {content: page, notices: []}
  const content = clean(page) ?? {...page, content: []}
  return {content, notices: [...notices]}
}
