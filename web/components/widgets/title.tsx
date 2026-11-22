import {ReactNode} from 'react'
import {cn} from 'web/lib/util/cn'

export function Title(props: {className?: string; children?: ReactNode}) {
  const {className, children} = props
  return (
    <h1 className={cn('mb-4 inline-block text-title sm:mb-6 sm:text-headline', className)}>
      {children}
    </h1>
  )
}
