import {CheckIcon} from '@heroicons/react/24/outline'
import {pillBase, pillSelectedSoftWhenChecked, pillUnselected} from 'web/components/widgets/pill'
import {cn} from 'web/lib/util/cn'

/**
 * A switch that qualifies the choice made in a row of pills rather than being one more choice in it:
 * "Trans" beside Woman / Man, "Trans too" beside Women / Men.
 *
 * It sits in the same row as a pill of its own kind: dashed until it is on, and in the tinted
 * selected state rather than the filled one the options use. A checkbox on a line of its own
 * underneath read as a separate, heavier question, and a link that revealed more options hid the
 * choice from whoever did not open it.
 *
 * `divider` puts a hairline before it, from `sm` up. Only for a row that keeps it on the options'
 * line: where the row wraps (a phone, one pill per line in the filter rail) the switch starts a line
 * of its own, and the hairline would be a stray mark at the end of the line above or in front of it.
 *
 * Goes where the row's last item goes: a child of `ChoicesToggleGroup`, or `MultiCheckbox`'s `trailing`.
 */
export function ModifierPill(props: {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  divider?: boolean
  className?: string
}) {
  const {checked, onChange, label, divider, className} = props
  const content = 'col-start-1 row-start-1 inline-flex items-center justify-center gap-1'
  // The same weight as the check `MultiCheckbox` draws on the options beside it.
  const check = <CheckIcon aria-hidden className="size-icon-xs shrink-0" strokeWidth={3} />
  return (
    <>
      {divider && (
        <span aria-hidden className="bg-line mx-0.5 hidden h-5 w-px self-center sm:block" />
      )}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          pillBase,
          pillUnselected,
          pillSelectedSoftWhenChecked,
          // Off: a dash loses half its ink to the gaps, so the edge is a step darker than a solid
          // unselected pill's, and hover goes one step further the same way.
          'inline-grid aria-[checked=false]:border-dashed aria-[checked=false]:border-fg-subtle aria-[checked=false]:hover:border-line-strong',
          className,
        )}
      >
        {/* Both states in one grid cell, so the pill is as wide off as on: with the check simply
            added, switching it on made it wider, and at the end of a full line it jumped to the next
            one from under the finger. The hidden copy holds the width; the label stays centred. */}
        <span aria-hidden className={cn(content, 'invisible')}>
          {check}
          {label}
        </span>
        <span className={content}>
          {checked && check}
          {label}
        </span>
      </button>
    </>
  )
}
