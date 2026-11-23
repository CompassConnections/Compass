import {flip, offset, shift, useFloating} from '@floating-ui/react'
import {Popover, PopoverButton, PopoverPanel} from '@headlessui/react'
import {NewBadge} from 'web/components/new-badge'
import {overlay} from 'web/components/widgets/surface'
import {cn} from 'web/lib/util/cn'

import {AnimationOrNothing} from '../comments/dropdown-menu'

export function CustomizeableDropdown(props: {
  menuWidth?: string
  buttonContent: (open: boolean) => React.ReactNode
  dropdownMenuContent: React.ReactNode | ((close: () => void) => React.ReactNode)
  buttonClass?: string
  className?: string
  buttonDisabled?: boolean
  closeOnClick?: boolean
  withinOverflowContainer?: boolean
  popoverClassName?: string
  showNewBadge?: boolean
  newBadgeClassName?: string
}) {
  const {
    menuWidth,
    buttonContent,
    dropdownMenuContent,
    buttonClass,
    className,
    buttonDisabled,
    withinOverflowContainer,
    popoverClassName,
    showNewBadge,
    newBadgeClassName,
  } = props

  const {refs, floatingStyles} = useFloating({
    strategy: withinOverflowContainer ? 'fixed' : 'absolute',
    middleware: [offset(8), flip(), shift({padding: 8})],
  })

  return (
    <Popover className={cn('relative inline-block text-left', className)}>
      {({open, close}) => (
        <>
          <PopoverButton
            ref={refs.setReference}
            className={cn(
              'relative flex cursor-pointer items-center',
              buttonClass,
              // The focus ring is for the keyboard. Headless UI hands focus back to this button in
              // script when the panel opens, which the browser counts as `:focus-visible`, so the
              // global ring showed on every tap. `data-focus` is set for keyboard focus only. While
              // the panel is open the edge takes the focus colour, as an open `Select` does.
              'outline-hidden data-focus:outline-2 data-focus:outline-offset-2 data-focus:outline-solid data-focus:outline-focus data-open:ring-focus',
              // Open beats hover: no gold tint or gold label inside the focus-coloured edge.
              'data-open:hover:bg-surface data-open:hover:text-fg data-open:hover:ring-focus',
            )}
            onClick={(e: React.MouseEvent<HTMLButtonElement>) => e.stopPropagation()}
            disabled={buttonDisabled}
          >
            {showNewBadge && <NewBadge classes={newBadgeClassName} />}
            {buttonContent(open)}
          </PopoverButton>

          <AnimationOrNothing show={open} animate={!withinOverflowContainer}>
            <PopoverPanel
              ref={refs.setFloating}
              style={floatingStyles}
              className={cn(
                overlay,
                'z-30 px-2 py-2 focus:outline-hidden',
                menuWidth ?? 'w-36',
                popoverClassName,
              )}
            >
              {typeof dropdownMenuContent === 'function'
                ? dropdownMenuContent(close)
                : dropdownMenuContent}
            </PopoverPanel>
          </AnimationOrNothing>
        </>
      )}
    </Popover>
  )
}
