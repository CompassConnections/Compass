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
 * support Compass, the financials, the member list, how to report a vulnerability. One reading
 * column, no rail (a handful of short sections does not need a table of contents).
 *
 * The block is centred in the page column, on the axis of the footer below it, and the text inside
 * keeps its left edge (2026-11-30, Martin). Until then the 36rem column was held to the left of a
 * 72rem frame, which left the right half of a desktop screen empty and the page off the footer's
 * axis. It is the idea of About's `aboutPage`: the frame is as wide as what it holds, then `mx-auto`.
 *
 * With `aside`, the page has a margin from `xl` up, on About's terms (`aboutColumns`: the same
 * breakpoint, a 16rem margin and a 3rem gutter), for `/financials`: its summary of the accounts
 * sits there, sticky, while the tables scroll. The main column is then 44rem instead of 36rem, so
 * the tables have room; the prose in it keeps the 36rem measure. Below `xl` the aside follows the
 * intro in the one column.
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
  aside,
  anchors,
  listRows,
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
  /**
   * The margin from `xl` up: the summary of the accounts on `/financials`. Below `xl` it follows
   * the intro, so a part of it that only makes sense beside the text (links to the sections) hides
   * itself there (`hidden xl:block`).
   */
  aside?: ReactNode
  /**
   * A fixed id for a section, keyed by the slug of its heading, for an anchor other pages link to
   * in every language: `/financials#supporters`. Without it the id is the slug of the translated
   * heading, which differs per locale.
   */
  anchors?: Partial<Record<string, string>>
  /**
   * Draw the lists of the markdown as rows between hairlines instead of bullets: for a list whose
   * items each carry a sentence or two and a link, the ways to help on `/contribute`
   * (docs/ui-guidelines.md §3, "a list is rows between hairlines").
   */
  listRows?: boolean
}) {
  const sections = sampleLast ? doc.sections.slice(0, -1) : doc.sections
  const sample = sampleLast ? doc.sections.at(-1) : undefined

  const components = listRows ? {...guideComponents, ...rowComponents} : guideComponents

  const header = (
    <>
      {showBack && <BackButton className="mb-6" />}
      <DocHeader doc={doc} meta={meta} />
      {afterLede && <div className={cn(docMeasure, '-mt-6 mb-12')}>{afterLede}</div>}
    </>
  )

  const body = (
    <>
      {sections.map((s) => (
        <section key={s.id} id={anchors?.[s.id] ?? s.id} className="mb-12 scroll-mt-24 last:mb-0">
          <h2 className={cn(sectionTitle, 'mb-4 mt-0 max-w-xl')}>{s.title}</h2>
          <MarkdownBody className="max-w-xl text-fg" components={components}>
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
    </>
  )

  if (!aside)
    return (
      // One column: the frame is the 36rem measure plus its padding (2rem a side from `sm`), so
      // `mx-auto` centres the text column itself. Shown alone (from sign-up, `showBack`) the page
      // has no sidebar, and the same rule centres it in the window.
      <article className={cn(docFrame, 'max-w-160')}>
        {header}
        <div className={docMeasure}>{body}</div>
      </article>
    )

  return (
    // Two columns from `xl`: 44 + 3 + 16 = 63rem, plus 2rem of padding a side. Below `xl` one
    // column of 44rem, for the tables. The header and the body stay in the first column and the
    // aside spans both rows, so the aside can stay in view (`sticky`) the length of the page.
    <article className={cn(docFrame, 'max-w-192 xl:max-w-268')}>
      <div className={guideColumns}>
        <div className="min-w-0 xl:col-start-1 xl:row-start-1">{header}</div>
        <aside className="-mt-6 mb-12 min-w-0 max-w-xl xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:mb-0 xl:mt-0 xl:max-w-none">
          {/* Level with the line under the title, as on `/donate`. */}
          <div className="xl:sticky xl:top-8 xl:mt-24">{aside}</div>
        </aside>
        <div className="min-w-0 xl:col-start-1 xl:row-start-2">{body}</div>
      </div>
    </article>
  )
}

/**
 * The two columns of a guide page with an aside. About's `aboutColumns` with a wider first column
 * (44rem, not 36rem), since what it holds wider than prose is tables. A grid template is layout
 * arithmetic, so it is written out here once.
 */
const guideColumns = 'xl:grid xl:grid-cols-[minmax(0,44rem)_16rem] xl:gap-x-12'

const rowComponents: Components = {
  // `list-none pl-0 mt-0` undoes globals.css's blanket `ul` rule, as `MarkdownBody`'s own list does.
  ul: ({node: _node, children, ...props}) => (
    <ul className="mb-6 mt-0 list-none pl-0 last:mb-0" {...props}>
      {children}
    </ul>
  ),
  li: ({node: _node, children, ...props}) => (
    <li className="border-b border-line py-3 first:border-t" {...props}>
      {children}
    </li>
  ),
}

const guideComponents: Components = {
  blockquote: ({node: _node, children, ...props}) => (
    <blockquote className="my-6 border-l border-line-strong pl-5 text-lead text-fg" {...props}>
      {children}
    </blockquote>
  ),
}
