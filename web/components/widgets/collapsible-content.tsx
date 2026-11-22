import {ChevronDownIcon, ChevronUpIcon} from '@heroicons/react/24/solid'
import {JSONContent} from '@tiptap/react'
import {MouseEventHandler, useEffect, useRef, useState} from 'react'
import {usePersistentLocalState} from 'web/hooks/use-persistent-local-state'
import {useSafeLayoutEffect} from 'web/hooks/use-safe-layout-effect'
import {cn} from 'web/lib/util/cn'

import {Row} from '../layout/row'
import {Content} from './editor'

export const COLLAPSIBLE_HEIGHT = 26 * 3 // line height is 26px
export const SHOW_COLLAPSE_TRESHOLD = 180

export function ShowMoreLessButton(props: {
  onClick?: MouseEventHandler<any> | undefined
  isCollapsed: boolean
  className?: string
  howManyMore?: number
  moreWhat?: string
}) {
  const {onClick, isCollapsed, className, howManyMore, moreWhat = ''} = props
  const howManyMoreText = howManyMore ? howManyMore + ' ' : ''

  return (
    <button
      className={cn('text-accent-fg hover:text-accent-fg z-10 select-none text-small', className)}
      onClick={onClick}
    >
      <Row className="items-center gap-0.5">
        {isCollapsed ? (
          <ChevronDownIcon className="size-icon-sm" />
        ) : (
          <ChevronUpIcon className="size-icon-sm" />
        )}
        {isCollapsed ? `Show ${howManyMoreText}more ${moreWhat}` : `Show less ${moreWhat}`}
      </Row>
    </button>
  )
}

export function CollapsibleContent(props: {
  content: JSONContent | string
  stateKey: string
  defaultCollapse?: boolean
  hideCollapse?: boolean
}) {
  const {content, stateKey, defaultCollapse, hideCollapse} = props
  const [shouldAllowCollapseOfContent, setShouldAllowCollapseOfContent] = useState(false)
  const contentRef = useRef<HTMLDivElement>(null)

  useSafeLayoutEffect(() => {
    if (contentRef.current) {
      if (contentRef.current.offsetHeight > SHOW_COLLAPSE_TRESHOLD) {
        setShouldAllowCollapseOfContent(true)
      }
    }
  }, [contentRef.current?.offsetHeight])
  if (shouldAllowCollapseOfContent && !hideCollapse) {
    return (
      <ActuallyCollapsibleContent
        content={content}
        stateKey={stateKey}
        defaultCollapse={defaultCollapse}
      />
    )
  }
  return (
    <div ref={contentRef}>
      <Content content={content} />
    </div>
  )
}

// Moved to its own component to reduce unnecessary isCollapsed states in local storage
function ActuallyCollapsibleContent(props: {
  content: JSONContent | string
  stateKey: string
  defaultCollapse?: boolean
}) {
  const {content, stateKey, defaultCollapse} = props
  const [isCollapsed, setCollapsed] = usePersistentLocalState<boolean>(
    defaultCollapse ?? false,
    stateKey,
  )
  useEffect(() => {
    if (defaultCollapse !== undefined) setCollapsed(defaultCollapse)
  }, [])

  return (
    <div>
      <div
        style={{height: isCollapsed ? COLLAPSIBLE_HEIGHT : 'auto'}}
        className="relative w-full overflow-hidden"
      >
        <Row className="justify-end gap-2">
          <ShowMoreLessButton
            onClick={() => setCollapsed(!isCollapsed)}
            isCollapsed={isCollapsed}
          />
        </Row>
        <Content content={content} />

        {isCollapsed && (
          <div className="from-page absolute bottom-0 h-8 w-full rounded-b-field bg-linear-to-t" />
        )}
      </div>
    </div>
  )
}
