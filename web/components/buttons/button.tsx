import {ComponentPropsWithoutRef, forwardRef, MouseEventHandler, ReactNode, Ref} from 'react'
import {LoadingIndicator} from 'web/components/widgets/loading-indicator'
import {cn} from 'web/lib/util/cn'

export type SizeType = '2xs' | 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl'
/**
 * The variants every screen should reach for:
 *
 *   primary         the main action on a view: solid fill
 *   secondary       everything else: outline (the default)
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
  | 'ghost'
  | 'danger'
  | 'danger-outline'
  | 'accent'
  | 'signup'
  | 'none'

const sizeClasses = {
  '2xs': 'px-2 py-1 text-caption',
  xs: 'px-2.5 py-1.5 text-small',
  sm: 'px-3 py-2 text-small',
  md: 'px-4 py-2 text-small',
  lg: 'px-4 py-2 text-body',
  xl: 'px-6 py-2.5 text-body font-semibold',
  '2xl': 'px-6 py-3 text-lead font-semibold',
}

export const baseButtonClasses =
  'font-md inline-flex items-center justify-center rounded-control ring-inset transition-colors disabled:cursor-not-allowed text-center'

const solid = 'disabled:bg-surface-sunken'
export const outline =
  'ring-1 ring-current disabled:ring-line disabled:text-fg-subtle disabled:bg-inherit'

export function buttonClass(size: SizeType, color: ColorType) {
  return cn(
    baseButtonClasses,
    sizeClasses[size],
    // The conversion CTA (sign-up) and every other main action. Distinct from 'accent', which is the
    // *tinted* secondary (amber-on-tan) — the sign-up button was once borrowing that one and so
    // rendered as a low-emphasis pill. Its amber tint is `accent-soft`.
    // No amber glow under it: coloured drop shadows are on the ui-guidelines anti-pattern list, and
    // the home page's own buttons dropped theirs. The fill carries the emphasis on its own.
    color === 'primary' && [solid, 'bg-primary hover:bg-primary-hover text-fg-on-primary'],
    // `fg`, not `fg-muted`: the muted step on the page canvas is 4.2:1 at 14px, just under AA.
    color === 'secondary' && [outline, 'text-fg hover:bg-surface-sunken'],
    color === 'ghost' && 'text-fg-subtle hover:text-fg disabled:opacity-50 disabled:bg-transparent',
    color === 'danger' && [solid, 'bg-danger hover:bg-danger/85 text-fg-inverse'],
    // `scarlet` is this theme's *grey* "no" token (`--color-scarlet-500` is 140 140 140), so the red
    // outline button rendered as a grey one — indistinguishable from `secondary` beside it. The
    // red ramp is the actual red. Hover also flips the label to white, or red-on-red was unreadable.
    color === 'danger-outline' && [
      outline,
      'text-danger ring-danger/40! hover:bg-danger hover:text-fg-inverse',
    ],
    // It hardcodes `px-4 py-2 text-small`, which silently fights the `size` its callers pass.
    color === 'accent' &&
      'w-fit border-line text-accent-fg bg-accent-soft hover:border-accent mb-4 rounded-full! border px-4 py-2 text-small transition-colors',
    // The sign-up button only. Dark ink on light amber in the dark theme, so "Join us" does not look
    // like every other filled button; white on deep amber in light. See `--color-cta-soft` in tokens.css.
    color === 'signup' && [
      'disabled:bg-surface-sunken rounded-field! bg-cta-soft hover:bg-cta-soft-hover text-cta-soft-ink',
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
    ...rest
  } = props

  return (
    <button
      type={type}
      className={cn(color && buttonClass(size, color), className)}
      disabled={disabled || loading}
      ref={ref}
      {...rest}
    >
      {loading && (
        <LoadingIndicator
          className="mr-2 w-fit self-stretch"
          size={size === '2xs' || size === 'xs' ? 'sm' : 'md'}
          spinnerClassName="w-[unset]! aspect-square"
        />
      )}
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
