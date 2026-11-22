import {flip, offset, shift, useFloating} from '@floating-ui/react'
import {Popover, PopoverButton, PopoverPanel} from '@headlessui/react'
import {EllipsisHorizontalIcon} from '@heroicons/react/24/solid'
import {ReactNode} from 'react'
import {AnimationOrNothing} from 'web/components/comments/dropdown-menu'
import {Col} from 'web/components/layout/col'
import {overlay} from 'web/components/widgets/surface'
import {cn} from 'web/lib/util/cn'

export default function DropdownMenu(props: {
  items: ReactNode[]
  icon?: ReactNode
  menuWidth?: string
  buttonClass?: string
  className?: string
  menuItemsClass?: string
  buttonDisabled?: boolean
  withinOverflowContainer?: boolean
  buttonContent?: (open: boolean) => ReactNode
}) {
  const {
    items,
    menuItemsClass,
    menuWidth,
    buttonClass,
    className,
    buttonDisabled,
    withinOverflowContainer,
    buttonContent,
  } = props

  const {refs, floatingStyles} = useFloating({
    strategy: withinOverflowContainer ? 'fixed' : 'absolute',
    middleware: [offset(8), flip(), shift({padding: 8})],
  })

  const icon = props.icon ?? <EllipsisHorizontalIcon className="size-icon" aria-hidden="true" />

  return (
    <Popover className={cn('relative inline-block text-left', className)}>
      {({open}) => (
        <>
          <PopoverButton
            ref={refs.setReference}
            className={cn('text-fg-subtle hover:text-fg flex items-center', buttonClass)}
            onClick={(e: React.MouseEvent<HTMLButtonElement>) => e.stopPropagation()}
            disabled={buttonDisabled}
          >
            <span className="sr-only">Open options</span>
            {buttonContent ? buttonContent(open) : icon}
          </PopoverButton>

          <AnimationOrNothing show={open} animate={!withinOverflowContainer}>
            <PopoverPanel
              ref={refs.setFloating}
              style={floatingStyles}
              className={cn(
                overlay,
                'z-30 mt-2 focus:outline-hidden',
                menuWidth ?? 'w-34',
                menuItemsClass,
                'p-1',
              )}
            >
              <Col className="gap-1">{items}</Col>
            </PopoverPanel>
          </AnimationOrNothing>
        </>
      )}
    </Popover>
  )
}
