import {ComponentPropsWithoutRef, forwardRef} from 'react'
import {useBlurAfterPick} from 'web/hooks/use-blur-after-pick'
import {cn} from 'web/lib/util/cn'

export const Select = forwardRef<HTMLSelectElement, ComponentPropsWithoutRef<'select'>>(
  (props, ref) => {
    const {className, children, onChange, onPointerDown, onKeyDown, ...rest} = props
    const blurAfterPick = useBlurAfterPick(onChange)

    return (
      <select
        ref={ref}
        className={cn(
          // The focus border shows while the select is focused. So that it does not linger after an
          // option is picked with the mouse, the select gives up focus then: see `useBlurAfterPick`.
          // Matches Input: same border token, same radius, same hover, same focus ring. It sat on `border-ink-300` with a
          // bare 1px focus border, so a select and a text field next to each other looked unrelated.
          'bg-surface text-fg border-line h-12 cursor-pointer self-start overflow-hidden rounded-control border pl-4 pr-10 text-small transition-all duration-150 hover:border-accent focus:outline-hidden focus-visible:border-focus focus-visible:ring-2 focus-visible:ring-focus/25',
          className,
        )}
        {...rest}
        onChange={blurAfterPick.onChange}
        onPointerDown={(e) => {
          blurAfterPick.onPointerDown()
          onPointerDown?.(e)
        }}
        onKeyDown={(e) => {
          blurAfterPick.onKeyDown()
          onKeyDown?.(e)
        }}
      >
        {children}
      </select>
    )
  },
)
