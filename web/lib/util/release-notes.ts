// Release bodies carry HTML comments that are notes to maintainers, not to readers — most notably the
// ready-to-paste store release notes at the end of each CHANGELOG.md entry. GitHub hides comments, but
// `react-markdown` (without `rehype-raw`) prints raw HTML as literal text, so they have to be removed
// before rendering. Unterminated comments are dropped to the end of the text, as a browser would.
export function stripHtmlComments(markdown: string): string {
  return markdown
    .replace(/<!--[\s\S]*?(-->|$)/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

// The markers a CHANGELOG.md entry is split on (see the header of that file). `<!--more-->` ends the
// highlights, `<!--tech-->` ends what members read. Both are comments, so GitHub hides them.
export const MORE_MARKER = '<!--more-->'
export const TECHNICAL_MARKER = '<!--tech-->'

export type ReleaseNotes = {
  // The release's one-line headline, or null for releases written before titles existed.
  title: string | null
  // What /news shows for a release: the highlights, or the whole summary when there is no `<!--more-->`.
  highlights: string
  // Everything else a member can notice ("All changes"), behind a toggle.
  more: string | null
  // Implementation notes for contributors, behind a second toggle.
  technical: string | null
}

// A title is a first line that is bold and nothing else: `**Choose who sees each part of your profile**`.
const TITLE_LINE = /^\*\*([^*\n]+)\*\*[ \t]*(\n|$)/

/**
 * Splits a release body into its four parts. Releases predating a convention still parse: no title line,
 * no `<!--more-->` (everything above `<!--tech-->` is the highlights) or no markers at all.
 * Comments are stripped only after splitting, since the markers are themselves comments.
 */
export function parseReleaseNotes(body: string): ReleaseNotes {
  const techIndex = body.indexOf(TECHNICAL_MARKER)
  const memberPart = techIndex === -1 ? body : body.slice(0, techIndex)
  const technical =
    techIndex === -1
      ? null
      : stripHtmlComments(body.slice(techIndex + TECHNICAL_MARKER.length)) || null

  const moreIndex = memberPart.indexOf(MORE_MARKER)
  let summary = moreIndex === -1 ? memberPart : memberPart.slice(0, moreIndex)
  const more =
    moreIndex === -1
      ? null
      : stripHtmlComments(memberPart.slice(moreIndex + MORE_MARKER.length)) || null

  summary = stripHtmlComments(summary)
  const titleMatch = summary.match(TITLE_LINE)
  const title = titleMatch ? titleMatch[1].trim() : null
  const highlights = titleMatch ? summary.slice(titleMatch[0].length).trim() : summary

  return {title, highlights, more, technical}
}
