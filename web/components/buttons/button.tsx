import {ComponentPropsWithoutRef, forwardRef, MouseEventHandler, ReactNode, Ref} from 'react'
import {LoadingIndicator} from 'web/components/widgets/loading-indicator'
import {hapticTap} from 'web/lib/haptics'
import {cn} from 'web/lib/util/cn'

export type SizeType = '2xs' | 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl'
/**
 * The variants every screen should reach for:
 *
 *   primary         the main action on a view: solid fill
 *   secondary       everything else: outline (the default)
 *   quiet           a toolbar control: hairline outline, muted label (Edit, Share, Saved searches)
 *   ghost           low emphasis, no chrome: icon buttons, "Cancel"
 *   danger          destructive, solid
 *   danger-outline  destructive, outline
 *   accent          a tinted pill for a secondary call to action
 *   signup          the sign-up button only
 *   none            no styling beyond the base
 */
export type ColorType =
  | 'primary'
  | 'secondary'
  | 'quiet'
  | 'ghost'
  | 'danger'
  | 'danger-outline'
  | 'accent'
  | 'signup'
  | 'none'

// Side padding is about half the button's height or a little more. A pill's ends are semicircles,
// so the label needs more room there than in a rectangle or it crowds the curve: at the old 16px a
// 36px-tall pill left the first letter almost touching it.
//
// Heights are one of three, plus a compact step: 36px, 48px and 56px, and 28px for an action tucked
// inside a dense row. The seven size names are kept so call sites do not change, but they no longer
// make seven heights (they made 26, 32, 36, 40 and 46px, with 34 and 38 from hand-built pills). 48
// is also the height of a form field, so a button beside an input lines up with it.
// `min-h`, not `h`: a label that wraps on a narrow screen grows the button instead of spilling out.
// (docs/ui-guidelines.md §3, "Control heights".)
const sizeClasses = {
  '2xs': 'min-h-7 px-3 py-1 text-caption',
  xs: 'min-h-9 px-3.5 py-1.5 text-small',
  sm: 'min-h-9 px-4 py-1.5 text-small',
  md: 'min-h-9 px-5 py-1.5 text-small',
  lg: 'min-h-12 px-6 py-2 text-body',
  xl: 'min-h-12 px-7 py-2 text-body font-semibold',
  '2xl': 'min-h-14 px-8 py-3 text-lead font-semibold',
}

/**
 * The shape of an icon-only action tucked into a dense row: the hide, save and message buttons on a
 * profile card. A 28px circle (the compact control height, docs/ui-guidelines.md §3, with the control
 * radius). Every such button takes its shape from here, so two of them side by side cannot differ.
 *
 * `min-h-0` is the part that is easy to lose: the sizes below carry a minimum height, which beats a
 * `size-*` class and turned two of the three card buttons into 24 by 36px ovals beside a 24px square.
 * Shape only, no colour: each button keeps its own states (saved, already messaged).
 */
export const compactIconButton = 'size-7 min-h-0 rounded-control p-1'

export const baseButtonClasses =
  // 500ms (`--duration-slow`), not Tailwind's 150ms: the primary button changes from navy to gold on
  // hover, and a change that large reads as a flash rather than a response when it is quick.
  // `box-shadow` is in the list because the outline of a `secondary` or `quiet` button is a ring,
  // and a ring is drawn as a box-shadow: `transition-colors` leaves it out, so the edge snapped to
  // its hover colour while the fill and label were still fading towards theirs.
  // `font-medium` (500, the weight for controls and labels, docs/ui-guidelines.md §2). It read
  // `font-md`, which is not a class, so every button was drawn at the body weight of 400 and only
  // the ones that added a weight of their own differed.
  'font-medium inline-flex items-center justify-center rounded-control ring-inset transition-[color,background-color,border-color,box-shadow] duration-(--duration-slow) ease-standard disabled:cursor-not-allowed text-center'

// The label changes with the fill: `fg-on-primary` is defined against the primary fill, and left on
// `surface-sunken` it was white on pale grey in light mode and near-black on dark grey in dark.
const solid = 'disabled:bg-surface-sunken disabled:text-fg-muted'
export const outline =
  'ring-1 ring-current disabled:ring-line disabled:text-fg-subtle disabled:bg-inherit'

export function buttonClass(size: SizeType, color: ColorType) {
  return cn(
    baseButtonClasses,
    sizeClasses[size],
    // The conversion CTA (sign-up) and every other main action. Distinct from 'accent', which is the
    // *tinted* secondary (gold on its own soft tint) — the sign-up button was once borrowing that one
    // and so rendered as a low-emphasis pill. Its tint is `accent-soft`.
    // No coloured glow under it: coloured drop shadows are on the ui-guidelines anti-pattern list, and
    // the home page's own buttons dropped theirs. The fill carries the emphasis on its own.
    color === 'primary' && [
      solid,
      'bg-primary hover:bg-primary-hover hover:text-fg-on-primary-hover text-fg-on-primary',
    ],
    // `fg`, not `fg-muted`: the muted step on the page canvas is 4.2:1 at 14px, just under AA.
    color === 'secondary' && [outline, 'text-fg hover:bg-surface-sunken'],
    // The control that sits in a row of its peers above content (profile header, search toolbar).
    // A hairline instead of `secondary`'s ink outline, so four of them in a row do not outweigh the
    // page they act on; gold arrives on hover. It was written out by hand in a dozen places, each
    // with a slightly different border, padding and label colour.
    color === 'quiet' &&
      'ring-1 ring-line-control bg-surface text-fg hover:ring-accent hover:bg-accent-soft hover:text-accent-fg disabled:text-fg-subtle disabled:bg-surface-sunken',
    color === 'ghost' && 'text-fg-subtle hover:text-fg disabled:opacity-50 disabled:bg-transparent',
    color === 'danger' && [solid, 'bg-danger hover:bg-danger/85 text-fg-inverse'],
    // The `secondary` button in the danger colour, and nothing else: same outline, same quiet tint
    // on hover, same transition. It used to flip to a solid red fill with a white label on hover,
    // which made it behave unlike every outline button beside it.
    color === 'danger-outline' && [outline, 'text-danger-fg hover:bg-danger-soft'],
    // It hardcodes `px-4 py-2 text-small`, which silently fights the `size` its callers pass.
    // The `py-2` is gone: with the border it made every one of these 38px, off the height scale
    // (docs/ui-guidelines.md §3). The vertical padding and the height now come from `size`.
    color === 'accent' &&
      'w-fit border-line text-accent-fg bg-accent-soft hover:border-accent mb-4 rounded-full! border px-4 text-small transition-colors',
    // The sign-up button only, so "Write your profile" does not look like every other filled button.
    // See `--color-cta-soft` in tokens.css for its fill and label in each theme.
    color === 'signup' && [
      'disabled:bg-surface-sunken bg-cta-soft hover:bg-cta-soft-hover text-cta-soft-ink',
    ],
  )
}

export const Button = forwardRef(function Button(
  props: {
    className?: string
    size?: SizeType
    color?: ColorType | null
    type?: 'button' | 'reset' | 'submit'
    loading?: boolean
  } & ComponentPropsWithoutRef<'button'>,
  ref: Ref<HTMLButtonElement>,
) {
  const {
    children,
    className,
    size = 'md',
    color = 'secondary',
    type = 'button',
    disabled = false,
    loading,
    onClick,
    ...rest
  } = props

  return (
    <button
      type={type}
      className={cn(color && buttonClass(size, color), className)}
      disabled={disabled || loading}
      ref={ref}
      {...rest}
      // A main action gives a tap under the finger in the native apps (lib/haptics.ts). Here, so
      // every `primary` button has it and no caller has to remember. A `submit` button with no
      // handler of its own passes through here too.
      onClick={(e) => {
        if (color === 'primary') hapticTap()
        onClick?.(e)
      }}
    >
      {/* The spinner has a place of its own, which is there whether or not it is shown. Put straight
          into the button, it was inserted before the label's text node, and a browser translating
          the page (Chrome, the Google app) replaces that node with `<font>` elements: React then
          asked for an insertion before a node that had left, `insertBefore` threw, and the press
          ended on "Something went wrong" (COMPASS-3W, on /signup). Inside this span it is appended,
          which needs no neighbour. `contents` gives the span no box, so the spinner is laid out as
          the button's own child, as before. */}
      <span className="contents">
        {loading && (
          <LoadingIndicator
            className="mr-2 w-fit self-stretch"
            size={size === '2xs' || size === 'xs' ? 'sm' : 'md'}
            spinnerClassName="w-[unset]! aspect-square"
          />
        )}
      </span>
      {children}
    </button>
  )
})

export function IconButton(props: {
  className?: string
  onClick?: MouseEventHandler<any> | undefined
  children?: ReactNode
  size?: SizeType
  type?: 'button' | 'reset' | 'submit'
  disabled?: boolean
}) {
  const {children, className, onClick, size = 'md', type = 'button', disabled = false} = props

  return (
    <Button
      type={type}
      size={size}
      color="ghost"
      className={className}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </Button>
  )
}
