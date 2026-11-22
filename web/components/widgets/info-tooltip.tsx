import {Placement} from '@floating-ui/react'
import {InformationCircleIcon} from '@heroicons/react/24/outline'
import {cn} from 'web/lib/util/cn'

import {Tooltip} from './tooltip'

export function InfoTooltip(props: {
  text: string
  className?: string
  children?: React.ReactNode
  size?: 'sm' | 'md' | 'lg'
  tooltipParams?: {
    className?: string
    placement?: Placement
  }
}) {
  const {text, className, children, size, tooltipParams} = props
  return (
    <Tooltip
      className={cn('inline-block', tooltipParams?.className)}
      text={text}
      placement={tooltipParams?.placement}
    >
      {children ? (
        <span className={cn('border-fg-muted cursor-help border-b border-dotted', className)}>
          {children}
        </span>
      ) : (
        <InformationCircleIcon
          className={cn(
            'text-fg-subtle -mb-1',
            className,
            size === 'sm' && 'size-icon-sm',
            size === 'md' && 'size-icon',
            size === 'lg' && 'size-icon-lg',
            !size && 'size-icon',
          )}
        />
      )}
    </Tooltip>
  )
}
