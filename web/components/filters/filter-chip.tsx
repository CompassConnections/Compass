import {XMarkIcon} from '@heroicons/react/24/solid'
import {Row} from 'web/components/layout/row'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

/**
 * One selected filter, as a pill with its remove button: "Women", "27 to 36", "Within 100 km of Lyon".
 *
 * The part that draws, on its own, so the filter summary and the home page's example search show the
 * same chip (docs/ui-redesign-plan.md, phase 6: the animation is built from the real components, never
 * from copies). Without `onClear` it is a still picture of a chip: no button, nothing to focus.
 */
export function FilterChip(props: {label: string; onClear?: () => void; className?: string}) {
  const {label, onClear, className} = props
  const t = useT()
  return (
    <Row
      // One line, always: a pill cannot hold a second one, and a long value ("Desire for
      // kids: ...") used to wrap to three inside `rounded-full`. The full text is in the title.
      // Ink label like every other outlined control; it was the accent, on six chips at once.
      className={cn(
        'max-w-full min-w-0 items-center min-h-9 gap-0.5 text-fg pl-3.5 rounded-full text-small bg-page border border-line',
        onClear ? 'pr-1' : 'pr-3.5',
        className,
      )}
    >
      <span className="truncate" title={label}>
        {label}
      </span>
      {onClear && (
        <button
          onClick={onClear}
          aria-label={t('filter.remove', 'Remove filter: {label}', {label})}
          className="text-fg-muted hover:text-fg hover:bg-surface-sunken focus-visible:ring-focus shrink-0 rounded-full p-2 outline-hidden transition-colors focus-visible:ring-2"
        >
          <XMarkIcon className="size-icon-xs" />
        </button>
      )}
    </Row>
  )
}
