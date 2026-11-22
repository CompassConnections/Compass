import {Extensions} from '@tiptap/core'
import {NodeViewWrapper, ReactNodeViewRenderer} from '@tiptap/react'
import {cn} from 'web/lib/util/cn'

import {getField} from './utils'

export const nodeViewMiddleware = (extensions: Extensions) => {
  return extensions.map((e) => {
    const renderReact = getField(e, 'renderReact')
    if (renderReact) {
      return e
        .extend({
          addNodeView: () =>
            ReactNodeViewRenderer((props: any) => (
              <NodeViewWrapper
                className={cn(e.name, 'contents', props.selected && '*:outline-dotted')}
              >
                {renderReact(
                  {
                    ...props.node.attrs,
                    deleteNode: props.deleteNode,
                  },
                  props.children,
                )}
              </NodeViewWrapper>
            )),
        })
        .configure(e.options)
    } else {
      return e
    }
  })
}
