import {ChevronDownIcon} from '@heroicons/react/24/outline'
import {MarkdownBody} from 'web/components/widgets/markdown-body'
import {FaqQuestion, tieClosingMark} from 'web/lib/faq'
import {cn} from 'web/lib/util/cn'

/**
 * One question, as a disclosure row.
 *
 * A row between hairlines, not a card: twenty-odd identical white rectangles down the page is the
 * "list where every item is its own card" the guidelines rule out (docs/ui-guidelines.md §3, §7).
 * The question is body-size sans, as on `/help`, so the page title and the section titles are the
 * only headings that read as headings.
 *
 * **The answer stays in the DOM when collapsed.** It is hidden by a `grid-template-rows` collapse, not
 * by unmounting — which is what keeps 22 answers' worth of text in the served HTML for crawlers, and
 * what lets a `#hash` deep link scroll to a question that has not been opened yet. Conditionally
 * rendering the body would have quietly traded away the SEO the build-time parse was for.
 *
 * The `0fr → 1fr` grid trick rather than a `max-height` guess: answers here range from two lines to
 * roughly thirty, so any single `max-height` is either a clipped answer or a long dead pause on the
 * short ones. Grid animates to the content's real height with no measurement.
 */
export function FaqItem({
  item,
  open,
  onToggle,
}: {
  item: FaqQuestion
  open: boolean
  onToggle: () => void
}) {
  return (
    <div
      id={item.id}
      // `scroll-mt` clears the sticky header when a deep link or a nav click scrolls here — without
      // it the question lands underneath the chrome.
      className="scroll-mt-28 border-b border-line"
    >
      {/* `m-0` because globals.css gives every heading `margin: 1.5rem 0 0.5rem` — inside a row whose
          padding already sets the spacing, that is 32px of dead height per question, times 22. */}
      <h3 className="m-0 font-figtree text-body">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={`${item.id}-panel`}
          // No focus classes: globals.css gives every button a 2px outline with a 2px offset, which
          // keeps the ring clear of the label.
          className="group flex w-full items-start gap-4 rounded-detail py-4 text-left"
        >
          <span className="flex-1 font-semibold leading-snug text-fg">
            {tieClosingMark(item.question)}
          </span>
          {/* A bare chevron. It used to sit in a grey disc that turned gold when open, which put a
              column of twenty-odd circles down the right edge of the page. */}
          <ChevronDownIcon
            aria-hidden
            strokeWidth={2}
            className={cn(
              'mt-0.5 size-icon shrink-0 text-fg-muted transition-[color,rotate] duration-(--duration-fast) ease-out group-hover:text-fg motion-reduce:transition-none',
              open && 'rotate-180 text-fg',
            )}
          />
        </button>
      </h3>

      <div
        id={`${item.id}-panel`}
        role="region"
        className={cn(
          'grid transition-[grid-template-rows] duration-(--duration-base) ease-out motion-reduce:transition-none',
          open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
        )}
      >
        {/* The clipper. The row collapses to zero height, so this has to hide the overflow or the
            answer stays painted over the row below it. */}
        <div className="overflow-hidden">
          {/* `inert` rather than `hidden` or unmounting: a zero-height `overflow-hidden` box still
              holds focusable links, so without this, tabbing through the page walks into every
              collapsed answer. `inert` takes the subtree out of the tab order and the accessibility
              tree while leaving it in the DOM, which is exactly the split this needs — invisible to
              a keyboard, still present for crawlers. */}
          {/* `pr-9` keeps the answer clear of the chevron's column, and `text-fg` because this is the
              page's body text (docs/ui-guidelines.md §1). */}
          <div className="pb-5 pr-9" inert={!open}>
            <MarkdownBody className="text-fg">{item.answer}</MarkdownBody>
          </div>
        </div>
      </div>
    </div>
  )
}
