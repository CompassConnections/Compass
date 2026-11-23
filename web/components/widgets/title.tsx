import {ReactNode} from 'react'
import {screenTitle} from 'web/components/widgets/headings'
import {cn} from 'web/lib/util/cn'

export function Title(props: {className?: string; children?: ReactNode}) {
  const {className, children} = props
  return <h1 className={cn(screenTitle, 'mb-4 inline-block sm:mb-6', className)}>{children}</h1>
}
