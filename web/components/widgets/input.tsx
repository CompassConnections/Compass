import {Search, X} from 'lucide-react'
import {ComponentPropsWithoutRef, forwardRef, Ref, useState} from 'react'
import {Row} from 'web/components/layout/row'
import {fieldBox, fieldFocusWithin} from 'web/components/widgets/form-field'
import {cn} from 'web/lib/util/cn'

/** Text input. Wraps html `<input>` */
export const Input = forwardRef(
  (
    props: {
      error?: boolean
      searchIcon?: boolean
    } & ComponentPropsWithoutRef<'input'>,
    ref: Ref<HTMLInputElement>,
  ) => {
    const {error, searchIcon, className, value, onChange, ...rest} = props
    const [hasValue, setHasValue] = useState(!!value)

    // `focus-within` rather than `focus`: with `searchIcon` the border lives on this wrapper while the
    // caret is in a child input, so a plain `focus:` variant never fires and the field lights up
    // nowhere. The ring is the only thing telling you which of forty fields you are typing into.
    // `cn`, so a caller's `h-10`, `w-64` or `shadow-md` replaces the default instead of fighting it.
    const rowClassName = cn(
      // The shared field look (`form-field.ts`), at the single-line height.
      fieldBox,
      fieldFocusWithin,
      'h-12 px-4 items-center gap-2',
      // A search field is a pill, everywhere: it is a control that filters what is on screen, like
      // the buttons beside it, not an answer in a form. Set here so no caller has to remember.
      searchIcon && 'rounded-control px-5',
      className,
    )

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      setHasValue(!!e.target.value)
      onChange?.(e)
    }

    const handleClear = () => {
      setHasValue(false)
      // Trigger onChange with empty value
      const syntheticEvent = {
        target: {value: ''},
      } as React.ChangeEvent<HTMLInputElement>
      onChange?.(syntheticEvent)
    }

    const elem = (
      <input
        ref={ref}
        step={0.001} // default to 3 decimal places
        value={value}
        onChange={handleChange}
        className={cn(
          // `placeholder:text-fg-subtle`: with nothing set, the placeholder falls through to the
          // browser's own #808080, a flat neutral grey in a palette that has no neutral greys in it
          // — beside warm-tan labels and warm-tan typed text it was the one cool thing in the row.
          // `fg-subtle` (ink-500) is the same muted tone every secondary label uses, a step quieter than the
          // `ink-700` a real answer is typed in. Deliberately not the accent: gold here would make
          // an empty field read as a filled or active one.
          'w-full bg-surface placeholder:text-fg-subtle invalid:border-danger invalid:text-danger-fg  invalid:placeholder-danger-fg focus:outline-hidden focus:ring-0 disabled:cursor-not-allowed text-body [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:m-0 [&::-webkit-outer-spin-button]:m-0',
          // Firefox ignores the -webkit- spin-button rules above and draws its own pair of arrows
          // inside the field, which on a narrow numeric input (a year, a height) takes a third of
          // the box. `appearance: textfield` is the half of the trick that it does listen to.
          rest.type === 'number' && '[appearance:textfield]',
          // With `searchIcon` the visible field is the wrapper below, so the input itself has to be
          // stripped: @tailwindcss/forms' base layer gives every `input[type=text]` a 1px border
          // (grey, and blue-600 once focused) plus its own padding, which drew a second rectangle
          // inside our pill and pushed the text away from the magnifier.
          searchIcon && 'border-0 p-0 shadow-none focus:border-0 focus:shadow-none',
          !searchIcon && rowClassName,
          // After the field's own classes, so the error border and text colour replace them.
          error
            ? 'border-danger text-danger-fg focus:border-danger focus:ring-danger placeholder-danger-fg' // matches invalid: styles
            : '',
        )}
        {...rest}
      />
    )

    if (searchIcon)
      return (
        <Row className={rowClassName}>
          {/* `fg-subtle` (ink-500), not `ink-400`: in dark mode `ink-400` is a literal neutral grey while the
              rest of the ramp is warm, so the icon read as a different family from the toolbar
              buttons standing right next to it, which are `ink-500` too. */}
          <Search className="size-icon-sm text-fg-subtle" />
          {elem}
          {hasValue && (
            <button
              type="button"
              onClick={handleClear}
              className="text-fg-subtle hover:text-accent-fg transition-colors"
            >
              <X className="size-icon-sm" />
            </button>
          )}
        </Row>
      )

    return elem
  },
)
