import {ReactNode} from 'react'
import {Subtitle} from 'web/components/widgets/subtitle'
import {cn} from 'web/lib/util/cn'

import {Col} from '../layout/col'

export const NewsTopicsContentContainer = (props: {
  className?: string
  containerContent: ReactNode
  header?: string
}) => {
  const {className, containerContent, header} = props

  return (
    <Col
      className={cn(
        'border-line bg-surface m-0 mb-4 rounded-field border object-contain px-3 py-1',
        className,
      )}
    >
      {header && <Subtitle className="mt-0!">{header}</Subtitle>}
      {containerContent}
    </Col>
  )
}
