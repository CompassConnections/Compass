/**
 * The heading styles, one per level. A heading takes one of these and adds only layout to it
 * (margins, a max width): never its own size, weight, tracking or leading.
 *
 * Before these, page titles came in five sizes and five weights (500 to 900) and section headings
 * in six sizes, each set by hand where the heading was written. Two screens next to each other in
 * the sidebar could open with titles that looked like different products.
 * (docs/ui-guidelines.md §2.)
 *
 * Weight is 600 throughout. Newsreader at 700 and above closes up at these sizes, and a heading is
 * already told apart from the text by its face and size.
 */

/** The one sentence of the home page and of each space's landing page. Larger than any other title,
 *  and used once per page. */
export const displayTitle =
  'font-heading text-hero font-semibold tracking-tight text-fg text-balance'

/** The title of a page you read: about, help, FAQ, legal and organisation pages, the blog. */
export const pageTitle =
  'font-heading text-page-title font-semibold leading-[1.08] tracking-tight text-fg text-balance'

/** The title of a screen you work in: messages, proposals, events, settings. One step smaller,
 *  because the content under it starts immediately and is the point. */
export const screenTitle = 'font-heading text-headline font-semibold tracking-tight text-fg'

/** A section within a page or screen. */
export const sectionTitle = 'font-heading text-title font-semibold tracking-tight text-fg'

/** A sub-section, or the title of one item in a list (a proposal, a release, a card). */
export const itemTitle = 'font-heading text-lead font-semibold leading-snug text-fg'
