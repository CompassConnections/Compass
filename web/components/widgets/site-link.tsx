export const linkClass =
  'break-anywhere hover:underline hover:decoration-accent hover:decoration-2 active:underline active:decoration-accent'

/**
 * A link that is a row of a list of links (`/organization`, `/elsewhere`).
 *
 * Ink, not gold: a page of thirty gold links would spend the accent on everything. Underlined at
 * rest, in a quieter grey that darkens to the text colour on hover and focus: with no underline a
 * link looked like any other line of text, and a phone, where these pages are mostly read, has no
 * hover to reveal it. The `span` (`rowLinkText`) carries the underline so the 40px row stays the
 * tap target.
 */
export const rowLink =
  'group/link flex min-h-10 items-center rounded-detail text-body text-fg focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus'
export const rowLinkText =
  'underline decoration-fg-subtle/60 underline-offset-4 transition-colors group-hover/link:decoration-fg group-focus-visible/link:decoration-fg'
