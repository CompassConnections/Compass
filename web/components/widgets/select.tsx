import {Listbox, ListboxButton, ListboxOption, ListboxOptions} from '@headlessui/react'
import {Check, ChevronDown} from 'lucide-react'
import {ReactNode, Ref} from 'react'
import {overlay} from 'web/components/widgets/surface'
import {useT} from 'web/lib/locale'
import {cn} from 'web/lib/util/cn'

export type SelectOption<T extends string = string> = {
  value: T
  label: ReactNode
  disabled?: boolean
}

/**
 * The one dropdown for picking a single value from a short list.
 *
 * It used to be a styled native `<select>`, with five more hand-styled ones beside it (the two
 * "Order by" pills, the language and font pickers, the event form). The closed control could be made
 * to match the design; the open list could not, because the browser draws it: a grey system menu
 * with a blue highlight, in a different font, that ignores the theme. This draws both halves itself,
 * and the list is the same floating panel as every other menu in the app (`overlay`).
 *
 * Built on Headless UI's Listbox, so the keyboard behaviour of a native select is kept: arrows,
 * Home/End, typing to jump to an option, Escape, and focus returning to the button.
 *
 * `size="md"` is a form field, the same height as `Input`. `size="sm"` is the pill used in toolbars
 * and beside a caption ("Order by:"). `size="toolbar"` is that pill at the 48px step, for a toolbar
 * that holds a search bar: controls in one row are one height, and call sites were reaching for
 * `h-12` to get there.
 */
export function Select<T extends string = string>(props: {
  value: T | null | undefined
  onChange: (value: T) => void
  options: SelectOption<T>[]
  size?: 'md' | 'sm' | 'toolbar' | 'toolbar-compact'
  /** Shown when `value` matches no option. */
  placeholder?: ReactNode
  disabled?: boolean
  /** Classes for the button. Merged with `cn`, so a caller's width, height or colours win. */
  className?: string
  /** Classes for the floating list. */
  menuClassName?: string
  id?: string
  /** Ref to the button: `.click()` opens the list, `.focus()` focuses the control. */
  buttonRef?: Ref<HTMLButtonElement>
  'data-testid'?: string
  'aria-label'?: string
  'aria-labelledby'?: string
}) {
  const {
    value,
    onChange,
    options,
    size = 'md',
    placeholder,
    disabled,
    className,
    menuClassName,
    id,
    buttonRef,
  } = props
  const selected = options.find((o) => o.value === value)
  const t = useT()
  // A blank option (value '' with no label) means "no answer". Closed, the control then shows the
  // placeholder in the placeholder colour, like an empty text field, instead of an empty box that
  // reads as broken; in the list the blank option is named, so there is something to click.
  const isBlank = !selected || selected.label === ''
  const blankLabel = t('select.no_answer', 'No answer')

  return (
    <Listbox value={value ?? null} onChange={(v) => v !== null && onChange(v)} disabled={disabled}>
      <ListboxButton
        ref={buttonRef}
        id={id}
        data-testid={props['data-testid']}
        aria-label={props['aria-label']}
        aria-labelledby={props['aria-labelledby']}
        className={cn(
          // Matches Input: same border token, same hover, same single-line focus edge.
          'group bg-surface text-fg border-line-control text-small inline-flex cursor-pointer items-center justify-between gap-2 self-start border text-left',
          'transition-colors duration-(--duration-fast) hover:border-fg-subtle focus:outline-hidden',
          // `data-focus` is keyboard focus only, so the edge does not linger after a pick with the
          // mouse. While the list is open the border alone holds the place.
          'data-open:border-focus data-focus:border-focus data-focus:ring-1 data-focus:ring-focus',
          'disabled:cursor-not-allowed disabled:opacity-50',
          // `md` is a form field and takes the field corner and text size; `sm` is a toolbar pill.
          size === 'md'
            ? 'h-12 rounded-field pl-4 pr-3 text-body'
            : size === 'toolbar'
              ? 'h-12 rounded-full pl-4 pr-3'
              : size === 'toolbar-compact'
                ? // `sm` on a phone, `toolbar` from `sm` up: for a toolbar whose phone layout puts
                  // the control on a 36px status line.
                  'h-9 rounded-full pl-3.5 pr-2.5 sm:h-12 sm:pl-4 sm:pr-3'
                : 'h-9 rounded-full pl-3.5 pr-2.5',
          className,
        )}
      >
        <span className={cn('truncate', isBlank && 'text-fg-subtle')}>
          {isBlank ? (placeholder ?? t('select.placeholder', 'Select…')) : selected.label}
        </span>
        <ChevronDown
          aria-hidden
          className="size-icon-sm shrink-0 opacity-60 transition-transform duration-(--duration-fast) group-data-open:rotate-180"
        />
      </ListboxButton>
      <ListboxOptions
        // Rendered in a portal and positioned by Headless UI: it cannot be clipped by a scrolling
        // parent, and it flips above the button near the bottom of the viewport.
        anchor={{to: 'bottom start', gap: 6, padding: 8}}
        transition
        className={cn(
          overlay,
          'text-fg text-small z-50 max-h-72! min-w-(--button-width) p-1.5 focus:outline-hidden',
          'origin-top transition duration-(--duration-instant) ease-out data-closed:scale-95 data-closed:opacity-0',
          menuClassName,
        )}
      >
        {options.map((option) => (
          <ListboxOption
            key={option.value}
            value={option.value}
            disabled={option.disabled}
            data-value={option.value}
            className={cn(
              'group/option flex min-h-9 cursor-pointer items-center justify-between gap-3 rounded-control px-3 py-2',
              'data-focus:bg-surface-sunken data-selected:font-semibold',
              'data-disabled:cursor-not-allowed data-disabled:opacity-50',
            )}
          >
            <span className={cn('truncate', option.label === '' && 'text-fg-muted')}>
              {option.label === '' ? blankLabel : option.label}
            </span>
            <Check
              aria-hidden
              className="text-accent-fg size-icon-sm invisible shrink-0 group-data-selected/option:visible"
            />
          </ListboxOption>
        ))}
      </ListboxOptions>
    </Listbox>
  )
}
