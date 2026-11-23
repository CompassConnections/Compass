import {ReactNode} from 'react'
import {sectionTitle} from 'web/components/widgets/headings'
import {cn} from 'web/lib/util/cn'

/**
 * The dark block a document page ends on: a heading, a sentence and one or two buttons.
 *
 * Same treatment as `StillStuck` at the bottom of `/faq` (`web/components/faq/faq-content.tsx`), for
 * the same reason: a page that ends on its last paragraph leaves the reader with nowhere to go. It
 * is for the page's next step, which is not one of its sections, so it stays out of the rail.
 *
 * A dark band is a small dark theme (docs/ui-guidelines.md §1): buttons passed as children need no
 * "on dark" classes.
 */
export function ClosingBand({
  title,
  text,
  children,
  className,
}: {
  title: string
  text: string
  /** The buttons. */
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        // No width of its own: `DocPage` caps it so it ends where the text above it does.
        'mt-14 overflow-hidden rounded-media bg-surface-inverse px-7 py-10 sm:px-10',
        className,
      )}
    >
      {/* Text over buttons at every width, as on `/faq`: side by side, the French and German
          buttons take more than half the band. */}
      <div className="flex flex-col gap-7">
        <div className="max-w-lg">
          <h2 className={cn(sectionTitle, 'mt-0 mb-3 text-fg-inverse')}>{title}</h2>
          <p className="text-body leading-relaxed text-fg-inverse/70">{text}</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-3">{children}</div>
      </div>
    </div>
  )
}
