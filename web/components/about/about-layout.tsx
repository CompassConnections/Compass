import {ReactNode} from 'react'
import {itemTitle, sectionTitle} from 'web/components/widgets/headings'
import {MarkdownBody} from 'web/components/widgets/markdown-body'
import {cn} from 'web/lib/util/cn'

/**
 * The layout of the about page: one column of prose at a reading width and, from `xl` up, a margin
 * beside it for figures and notes (docs/ui-redesign-plan.md, phase 6, "The about page").
 *
 * Every part of the page is built from these few pieces, so the text column and the margin keep one
 * left edge each from the title to the signature. Below `xl` there is no room for a margin, and what
 * sits in it follows the paragraph it belongs to.
 *
 * `/how-it-works`, the manual that left the about page, is set with the same pieces, so the two read
 * as one publication. Each page keeps its own list of parts (`about-parts.ts`,
 * `how-it-works-parts.ts`) and hands a part its heading.
 */

/**
 * The two columns. 36rem holds about 70 characters of body text; the margin is wide enough for a
 * ballot or a chart and no wider. A grid template is layout arithmetic, so it is written out here
 * once instead of being picked from the spacing scale.
 */
export const aboutColumns = 'xl:grid xl:grid-cols-[minmax(0,36rem)_16rem] xl:gap-x-12'

/**
 * The wrapper of a page laid out this way. From `xl` it is exactly as wide as the two columns and
 * their gutter (36 + 3 + 16 = 55rem) plus its own padding (2rem a side), so the hairline above each
 * part ends where the margin does. Under `max-w-5xl` alone the hairlines ran 5rem past the figures.
 *
 * `mx-auto`: the block is centred in the page column, as the footer below it is. Held to the left of
 * a column wider than itself, it left all the spare room on its right and sat off the footer's axis
 * on a wide screen. The text inside keeps its left edge.
 */
export const aboutPage = 'mx-auto w-full max-w-5xl px-4 pb-24 pt-8 sm:px-8 lg:pt-6 xl:max-w-236'

/**
 * A headed part of a page: the anchor a link or the table of contents jumps to, and its heading.
 * Each page lists its parts in one place, because the table of contents repeats the headings word
 * for word.
 */
export type PagePart<Id extends string = string> = {id: Id; title: string}

/** One part of the page: a hairline, its heading, then blocks of text. */
export function AboutPart(props: PagePart & {children: ReactNode}) {
  const {id, title, children} = props
  return (
    // `scroll-mt` so a jump from the table of contents does not land the heading under the top edge.
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="mt-16 scroll-mt-8 border-t border-line pt-10"
    >
      <h2 id={`${id}-title`} className={cn(sectionTitle, 'mb-6 mt-0 max-w-xl')}>
        {title}
      </h2>
      {/* `gap`, not `space-y`: the children set margins of their own (`mb-0` on a heading, `m-0` on
          a figure), and those would cancel the margin `space-y` works with. */}
      <div className="flex flex-col gap-6">{children}</div>
    </section>
  )
}

/**
 * A sub-section of a part. `mt-0`: globals.css gives every `h3` a top margin of its own. The negative
 * bottom margin takes back most of the part's gap, so the heading sits with the text it introduces
 * and away from the text before it.
 */
export function AboutSubheading(props: {children: ReactNode; className?: string}) {
  return (
    // One step down the scale below `sm`: on a phone the part's title is at the floor of its clamp,
    // 20px, which is this heading's size too, and the two levels stacked ("What we can improve"
    // over "There may be few people for you") looked like one. From `sm` the title has grown past it.
    <h3 className={cn(itemTitle, '-mb-4 mt-0 max-w-xl pt-4 max-sm:text-body', props.className)}>
      {props.children}
    </h3>
  )
}

/**
 * Text in the reading column, with what belongs beside it in the margin. The margin content comes
 * after the text in the document, which is also where it sits on a phone, unless `asideFirst` puts
 * it before.
 */
export function AboutBlock(props: {
  children: ReactNode
  aside?: ReactNode
  /**
   * Lets a margin figure that is taller than its text run on beside the blocks that follow, in place
   * of holding the text column open with blank space. Only for a block whose next neighbours have
   * nothing in the margin.
   */
  asideRunsOn?: boolean
  /**
   * Puts the margin content before the text in the document, so that below `xl` it sits above the
   * text instead of after it: for a figure the text is read in the light of, such as the founder's
   * portrait beside "Why I started it". From `xl` the grid still sets it in the margin, level with
   * the first paragraph.
   */
  asideFirst?: boolean
  className?: string
}) {
  const {children, aside, asideRunsOn, asideFirst, className} = props
  const text = (
    <div
      className={cn(
        'flex min-w-0 max-w-xl flex-col gap-4',
        asideFirst && 'xl:col-start-1 xl:row-start-1',
      )}
    >
      {children}
    </div>
  )
  const margin = aside && (
    <div
      className={cn(
        'min-w-0 max-w-xl xl:mt-1 xl:max-w-none',
        asideFirst ? 'mb-6 xl:col-start-2 xl:row-start-1 xl:mb-0' : 'mt-6',
        asideRunsOn && 'xl:h-0',
      )}
    >
      {aside}
    </div>
  )
  return (
    <div className={cn(aboutColumns, className)}>
      {asideFirst ? margin : text}
      {asideFirst ? text : margin}
    </div>
  )
}

/**
 * A figure too wide for the text column, such as the row of members in "Who is here": on a wide
 * screen it runs across the column and the margin, and keeps their two outer edges.
 */
export function AboutWide(props: {children: ReactNode}) {
  return (
    <div className={aboutColumns}>
      <div className="min-w-0 max-w-3xl xl:col-span-2 xl:max-w-none">{props.children}</div>
    </div>
  )
}

/**
 * One paragraph. It takes a string, because the links of a sentence are written inside it as
 * Markdown: a translator gets the whole sentence with its links in place, not three fragments
 * around an anchor.
 */
export function AboutText(props: {children: string; className?: string}) {
  // `text-fg`, not the renderer's muted default: this is the body of the page, and body text is
  // held to 7:1 (docs/ui-guidelines.md §1).
  return <MarkdownBody className={cn('text-fg', props.className)}>{props.children}</MarkdownBody>
}

/**
 * A note in the margin: a remark on the paragraph beside it, quieter than the text. In the margin it
 * hangs from a hairline, like the figures there. In the column, on a narrow screen, the rule runs
 * down its left side instead, so it is not one more horizontal line between two paragraphs.
 */
export function AboutNote(props: {children: string}) {
  return (
    <MarkdownBody className="border-l border-line-strong/30 pl-4 text-small text-fg-muted xl:border-l-0 xl:border-t xl:border-line xl:pl-0 xl:pt-3">
      {props.children}
    </MarkdownBody>
  )
}

/** An artefact with the line that says what it is. */
export function AboutFigure(props: {children: ReactNode; caption?: string; className?: string}) {
  const {children, caption, className} = props
  return (
    <figure className={cn('m-0', className)}>
      {children}
      {caption && (
        <figcaption className="mt-2.5">
          <MarkdownBody className="text-caption text-fg-muted">{caption}</MarkdownBody>
        </figcaption>
      )}
    </figure>
  )
}
