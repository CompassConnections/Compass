import {ComponentPropsWithoutRef, forwardRef} from 'react'
import {cn} from 'web/lib/util/cn'

export const Card = forwardRef(function Card(
  props: ComponentPropsWithoutRef<'div'>,
  ref: React.Ref<HTMLDivElement>,
) {
  const {children, className, ...rest} = props
  return (
    <div
      // A hairline, not a shadow, and nothing on hover: a card that is not a link should not react to
      // the pointer (docs/ui-guidelines.md §3). A clickable one adds `surfaceHover` from surface.tsx.
      className={cn('bg-surface border-line rounded-card border', className)}
      ref={ref}
      {...rest}
    >
      {children}
    </div>
  )
})
