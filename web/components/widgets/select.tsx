import {ComponentPropsWithoutRef, forwardRef} from 'react'
import {cn} from 'web/lib/util/cn'

export const Select = forwardRef<HTMLSelectElement, ComponentPropsWithoutRef<'select'>>(
  (props, ref) => {
    const {className, children, ...rest} = props

    return (
      <select
        ref={ref}
        className={cn(
          // Matches Input: same border token, same radius, same hover, same focus ring. It sat on `border-ink-300` with a
          // bare 1px focus border, so a select and a text field next to each other looked unrelated.
          'bg-surface text-fg border-line h-12 cursor-pointer self-start overflow-hidden rounded-control border pl-4 pr-10 text-small transition-all duration-150 hover:border-accent focus:border-focus focus:outline-hidden focus:ring-2 focus:ring-focus/25',
          className,
        )}
        {...rest}
      >
        {children}
      </select>
    )
  },
)
