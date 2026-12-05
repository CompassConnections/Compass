import {pageTitle} from 'web/components/widgets/headings'
import {MarkdownBody} from 'web/components/widgets/markdown-body'
import {MarkdownDoc} from 'web/lib/markdown-doc'
import {cn} from 'web/lib/util/cn'

/**
 * The top of every page rendered from a markdown file: title, an optional line under it (a "last
 * updated" date) and the intro. Shared by `DocPage` and `GuidePage`, so a policy and a guide open
 * the same way and differ only in what follows.
 */
export function DocHeader({doc, meta}: {doc: MarkdownDoc; meta?: string}) {
  return (
    <header className="mb-12 max-w-xl">
      <h1 className={cn(pageTitle, 'mb-5')}>{doc.title}</h1>
      {meta && <p className="mb-5 text-small text-fg-muted">{meta}</p>}
      {/* `text-fg`: the lede is the page's opening statement, and its size already sets it apart from
          the body. It was `fg-muted`, which made the sentence that says what the page is about dimmer
          than the paragraphs under it, with its bold words alone at full strength, and left it at
          5.8:1 on the light page where body text needs 7:1 (docs/ui-guidelines.md §1). */}
      {doc.lede && <MarkdownBody className="text-lead/8! text-fg">{doc.lede}</MarkdownBody>}
    </header>
  )
}

/** The frame both templates sit in: the same gutters and the same top and bottom space. */
export const docFrame = 'mx-auto w-full px-5 pb-24 pt-8 sm:px-8 sm:pt-12'

/** The reading column: about 78 characters of body text a line (docs/ui-guidelines.md §2). */
export const docMeasure = 'min-w-0 max-w-xl'
