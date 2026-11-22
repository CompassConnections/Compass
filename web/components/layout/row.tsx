import {ComponentPropsWithoutRef, forwardRef} from 'react'
import {cn} from 'web/lib/util/cn'

export const Row = forwardRef(function Row(
  props: ComponentPropsWithoutRef<'div'>,
  ref: React.Ref<HTMLDivElement>,
) {
  const {children, className, ...rest} = props
  return (
    <div className={cn('flex flex-row', className)} ref={ref} {...rest}>
      {children}
    </div>
  )
})
