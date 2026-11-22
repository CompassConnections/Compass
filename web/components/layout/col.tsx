import {ComponentPropsWithoutRef, forwardRef} from 'react'
import {cn} from 'web/lib/util/cn'

export const Col = forwardRef(function Col(
  props: ComponentPropsWithoutRef<'div'>,
  ref: React.Ref<HTMLDivElement>,
) {
  const {children, className, ...rest} = props

  return (
    <div className={cn('flex flex-col', className)} ref={ref} {...rest}>
      {children}
    </div>
  )
})
