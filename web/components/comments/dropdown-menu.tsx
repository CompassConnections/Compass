import {flip, offset, shift, useFloating} from '@floating-ui/react'
import {Popover, PopoverButton, PopoverPanel, Transition} from '@headlessui/react'
import {
  ChevronDownIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  EllipsisHorizontalIcon,
} from '@heroicons/react/24/solid'
import {toKey} from 'common/parsing'
import {Fragment, ReactNode} from 'react'
import {Col} from 'web/components/layout/col'
import {Row} from 'web/components/layout/row'
import {overlay} from 'web/components/widgets/surface'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

export type DropdownItem = {
  name: string
  icon?: ReactNode
  onClick: () => void | Promise<void>
  /**
   * Makes this item open a second menu beside the first instead of acting itself (its own `onClick`
   * is then not called). One level only. Picking a sub-item closes both menus.
   */
  subItems?: DropdownItem[]
}

// `px-3`, not `px-4`: the panel's own `p-1.5` insets the row, so the label still starts 18px from the
// panel's edge.
const ITEM_CLASS = 'text-fg flex w-full gap-2 px-3 py-2 text-left text-small rounded-control'
// Padding on all four sides, so a highlighted row is a pill floating inside the panel. With only
// vertical padding the highlight ran flush to the panel's sides and its corners poked out past the
// panel's rounded ones. 6px makes the row's radius concentric with the panel's 24px.
const PANEL_PADDING_CLASS = 'p-1.5'
const ITEM_HOVER_CLASS = 'hover:bg-surface-sunken'

export default function DropdownMenu(props: {
  items: DropdownItem[]
  icon?: ReactNode
  menuWidth?: string
  buttonClass?: string
  className?: string
  menuItemsClass?: string
  buttonDisabled?: boolean
  selectedItemName?: string
  closeOnClick?: boolean
  withinOverflowContainer?: boolean
  buttonContent?: (open: boolean) => ReactNode
  testId?: string
}) {
  const {
    items,
    menuItemsClass,
    menuWidth,
    buttonClass,
    className,
    buttonDisabled,
    selectedItemName,
    closeOnClick,
    withinOverflowContainer,
    buttonContent,
    testId,
  } = props

  const {refs, floatingStyles} = useFloating({
    strategy: withinOverflowContainer ? 'fixed' : 'absolute',
    middleware: [offset(8), flip(), shift({padding: 8})],
  })

  const icon = props.icon ?? <EllipsisHorizontalIcon className="size-icon" aria-hidden="true" />

  if (items.length === 0) return null

  return (
    <Popover className={cn('relative inline-block text-left', className)}>
      {({open, close}) => (
        <>
          <PopoverButton
            data-testid={testId ?? 'profile-compatibility-dropdown'}
            ref={refs.setReference}
            className={cn(
              'text-fg-subtle hover:text-fg flex cursor-pointer items-center transition-colors',
              // Keyboard focus in the focus colour, not the browser's outline.
              'rounded-detail outline-hidden focus-visible:ring-2 focus-visible:ring-focus',
              buttonClass,
            )}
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
                PANEL_PADDING_CLASS,
              )}
            >
              {items.map((item) =>
                item.subItems ? (
                  <SubMenu key={item.name} item={item} closeParent={close} />
                ) : (
                  <button
                    key={item.name}
                    onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
                      e.stopPropagation()
                      e.preventDefault()
                      item.onClick()
                      if (closeOnClick) close()
                    }}
                    className={cn(
                      ITEM_CLASS,
                      selectedItemName && item.name === selectedItemName
                        ? 'bg-accent-soft'
                        : ITEM_HOVER_CLASS,
                    )}
                  >
                    {item.icon && <div className="w-5">{item.icon}</div>}
                    {item.name}
                  </button>
                ),
              )}
            </PopoverPanel>
          </AnimationOrNothing>
        </>
      )}
    </Popover>
  )
}

/**
 * A menu item that opens a second menu. A nested Popover, so the first menu stays open behind it and
 * Escape or a click outside closes them in order. It opens to the left of the item — these menus hang
 * off the right edge of a toolbar — and flips or shifts to stay on screen, which on a phone puts it
 * over the first menu rather than off the side.
 */
function SubMenu(props: {item: DropdownItem; closeParent: () => void}) {
  const {item, closeParent} = props
  const {refs, floatingStyles} = useFloating({
    placement: 'left-start',
    // Beside the item where there is room for it; under it otherwise. On a phone neither side has
    // room (the first menu is most of the screen's width), and without the fallback the panel
    // opened off the left edge.
    middleware: [
      offset(4),
      flip({fallbackPlacements: ['bottom-end', 'bottom-start'], padding: 8}),
      shift({padding: 8}),
    ],
  })
  return (
    <Popover className="relative">
      {({open}) => (
        <>
          <PopoverButton
            ref={refs.setReference}
            aria-haspopup="menu"
            // `items-center`: the icon, the label and the chevron are three different heights.
            className={cn(
              ITEM_CLASS,
              'items-center',
              open ? 'bg-surface-sunken' : ITEM_HOVER_CLASS,
            )}
            onClick={(e: React.MouseEvent<HTMLButtonElement>) => e.stopPropagation()}
          >
            {item.icon && <div className="flex w-5 items-center">{item.icon}</div>}
            <span className="flex-1">{item.name}</span>
            <ChevronRightIcon className="text-fg-subtle size-icon-sm shrink-0" aria-hidden />
          </PopoverButton>
          <PopoverPanel
            ref={refs.setFloating}
            style={floatingStyles}
            className={cn(overlay, PANEL_PADDING_CLASS, 'z-40 w-56 focus:outline-hidden')}
          >
            {item.subItems!.map((sub) => (
              <button
                key={sub.name}
                onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
                  e.stopPropagation()
                  e.preventDefault()
                  sub.onClick()
                  closeParent()
                }}
                className={cn(ITEM_CLASS, ITEM_HOVER_CLASS)}
              >
                {sub.icon && <div className="w-5">{sub.icon}</div>}
                {sub.name}
              </button>
            ))}
          </PopoverPanel>
        </>
      )}
    </Popover>
  )
}

export const AnimationOrNothing = (props: {
  animate: boolean
  show: boolean
  children: ReactNode
}) => {
  return props.animate ? (
    <Transition
      as={Fragment}
      enter="transition ease-out duration-(--duration-instant)"
      enterFrom="transform opacity-0 scale-95"
      enterTo="transform opacity-100 scale-100"
      leave="transition ease-in duration-(--duration-instant)"
      leaveFrom="transform opacity-100 scale-100"
      leaveTo="transform opacity-0 scale-95"
      show={props.show}
    >
      {props.children}
    </Transition>
  ) : (
    <>{props.children}</>
  )
}

export function DropdownOptions(props: {
  items: Record<string, any>
  onClick: (item: any) => void
  activeKey: string
  translationPrefix?: string
}) {
  const {items, onClick, activeKey, translationPrefix} = props
  const t = useT()

  const translateOption = (key: string, value: string) => {
    if (!translationPrefix) return value
    return t(`${translationPrefix}.${toKey(key)}`, value)
  }

  return (
    <Col>
      {Object.entries(items).map(([key, item]) => (
        <button
          key={key}
          onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
            e.stopPropagation()
            e.preventDefault()
            onClick(key)
          }}
          className={cn(
            key === activeKey ? 'bg-accent-soft' : 'hover:bg-surface-sunken hover:text-fg',
            'text-fg-muted flex w-full gap-2 px-4 py-2 text-left text-small rounded-field',
          )}
        >
          {item.icon && <div className="w-5">{item.icon}</div>}
          {translateOption(key, item.label ?? item)}
        </button>
      ))}
    </Col>
  )
}

export function DropdownButton(props: {open: boolean; content: ReactNode}) {
  const {open, content} = props
  return (
    <Row className="hover:text-fg-muted items-center gap-0.5 transition-all">
      {content}
      <span className="text-fg-subtle">
        {open ? (
          <ChevronUpIcon className="size-icon-sm" />
        ) : (
          <ChevronDownIcon className="size-icon-sm" />
        )}
      </span>
    </Row>
  )
}
