import {ReactNode} from 'react'
import {Components} from 'react-markdown'
import {BackButton} from 'web/components/back-button'
import {docFrame, DocHeader, docMeasure} from 'web/components/doc/doc-header'
import {sectionTitle} from 'web/components/widgets/headings'
import {MarkdownBody} from 'web/components/widgets/markdown-body'
import {surface} from 'web/components/widgets/surface'
import {MarkdownDoc} from 'web/lib/markdown-doc'
import {cn} from 'web/lib/util/cn'

/**
 * The template for a short markdown page that is read once, top to bottom: the bio guide, how to
 * support Compass, the financials, the member list, how to report a vulnerability. Title and intro on the left edge, one reading
 * column, no rail (a handful of short sections does not need a table of contents).
 *
 * The other template is `DocPage`, for a document people jump into and link to by clause (terms,
 * privacy, the constitution). Both open with `DocHeader` and render their text through
 * `MarkdownBody`, so they differ in navigation, not in typography. A new markdown page takes one of
 * the two; it does not get a layout of its own.
 *
 * It started as the bio guide, which replaced eleven numbered sections of "bullets, then an
 * example", a checklist nobody could write a bio from without sounding like the checklist.
 *
 * Two things are not body text and are set apart from it:
 *  - a quoted example inside a section, one size up with a plain rule, so a member's voice is told
 *    apart from the guide's without italics or the accent colour (not the heading face: its word
 *    space closes up after a full stop in running text);
 *  - with `sampleLast`, the last section of the markdown, which is a whole worked example (a
 *    sample bio). It goes in the one card on the page, because it is one object standing alone.
 */
export function GuidePage({
  doc,
  meta,
  afterLede,
  after,
  sampleLast,
  showBack,
}: {
  doc: MarkdownDoc
  /** Optional line under the title, e.g. the date the page was last updated. */
  meta?: string
  /**
   * A component to draw after a section's text, keyed by the section's id: the tables and the
   * supporter list on `/financials`. The prose stays in the markdown and the figures in a
   * component, so a figure is computed once instead of typed into three locale files. Ids are
   * slugs of the translated heading, so a page passing this looks them up in the doc it renders.
   */
  after?: Partial<Record<string, ReactNode>>
  /** A component under the intro, before the first section: the opening figures of `/financials`. */
  afterLede?: ReactNode
  /** Show the last section as a worked example in a card instead of as one more section. */
  sampleLast?: boolean
  /** The page is shown alone, without the app's navigation (opened from sign-up). */
  showBack?: boolean
}) {
  const sections = sampleLast ? doc.sections.slice(0, -1) : doc.sections
  const sample = sampleLast ? doc.sections.at(-1) : undefined

  return (
    <article
      className={cn(
        docFrame,
        // Inside the app the column starts at the page's left edge, like every page you read. Shown
        // alone (from sign-up) there is no sidebar to anchor that edge, so the column is centred.
        showBack ? 'max-w-2xl' : 'max-w-6xl',
      )}
    >
      {showBack && <BackButton className="mb-6" />}
      <DocHeader doc={doc} meta={meta} />
      {afterLede && <div className={cn(docMeasure, '-mt-6 mb-12')}>{afterLede}</div>}

      <div className={docMeasure}>
        {sections.map((s) => (
          <section key={s.id} id={s.id} className="mb-12 scroll-mt-24 last:mb-0">
            <h2 className={cn(sectionTitle, 'mb-4 mt-0')}>{s.title}</h2>
            <MarkdownBody className="text-fg" components={guideComponents}>
              {s.body}
            </MarkdownBody>
            {after?.[s.id]}
          </section>
        ))}

        {sample && (
          <section id={sample.id} className="mt-12 scroll-mt-24 border-t border-line pt-12">
            <h2 className={cn(sectionTitle, 'mb-5 mt-0')}>{sample.title}</h2>
            <div className={cn(surface, 'px-6 py-7 sm:px-9 sm:py-9')}>
              <MarkdownBody className="text-fg">{sample.body}</MarkdownBody>
            </div>
          </section>
        )}
      </div>
    </article>
  )
}

const guideComponents: Components = {
  blockquote: ({node: _node, children, ...props}) => (
    <blockquote className="my-6 border-l border-line-strong pl-5 text-lead text-fg" {...props}>
      {children}
    </blockquote>
  ),
}
