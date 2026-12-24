import {Placement} from '@floating-ui/react'
import {InformationCircleIcon} from '@heroicons/react/24/outline'
import {cn} from 'web/lib/util/cn'

import {Tooltip} from './tooltip'

export function InfoTooltip(props: {
  text: string
  className?: string
  children?: React.ReactNode
  size?: 'sm' | 'md' | 'lg'
  tooltipParams?: {
    className?: string
    placement?: Placement
  }
}) {
  const {text, className, children, size, tooltipParams} = props
  return (
    <Tooltip
      className={cn('inline-block', tooltipParams?.className)}
      text={text}
      placement={tooltipParams?.placement}
    >
      {children ? (
        <span className={cn('border-fg-muted cursor-help border-b border-dotted', className)}>
          {children}
        </span>
      ) : (
        // A button, not a bare icon, as in `StatBaseNote`: it takes keyboard focus (Enter or Space
        // opens the tooltip, the global ring shows where the focus is), and the text is its
        // accessible name, so a screen reader hears it without opening anything.
        // The padding widens the place to tap, and the negative margins take it back so the icon
        // stays where a bare one stood. The bottom margin takes 4px more: inside a line of prose
        // that drops the icon 4px under the baseline (it was `-mb-1` on the icon). On a centred row
        // of its own, pass `-mb-1!` to undo the drop.
        // The ring is drawn inside the button's edge (the global one sits 2px outside it): the
        // icon stands one space after a word, and a ring outside the padding ran over its last letter.
        <button
          type="button"
          aria-label={text}
          className={cn(
            '-m-1 -mb-2 block cursor-help rounded-full p-1 -outline-offset-2',
            className,
          )}
        >
          <InformationCircleIcon
            aria-hidden
            className={cn(
              'text-fg-subtle',
              size === 'sm' && 'size-icon-sm',
              size === 'md' && 'size-icon',
              size === 'lg' && 'size-icon-lg',
              !size && 'size-icon',
            )}
          />
        </button>
      )}
    </Tooltip>
  )
}
