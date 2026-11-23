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
