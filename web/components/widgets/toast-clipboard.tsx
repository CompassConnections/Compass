import {ClipboardIcon} from '@heroicons/react/24/outline'
import {Row} from 'web/components/layout/row'
import {cn} from 'web/lib/util/cn'

export function ToastClipboard(props: {className?: string}) {
  const {className} = props
  return (
    <Row
      className={cn(
        'border-line absolute items-center' +
          'divide-line bg-surface gap-2 divide-x rounded-field border-2 ' +
          'h-15 text-fg-subtle z-10 w-60 p-2 pr-3',
        className,
      )}
    >
      <ClipboardIcon height={20} className={'mr-2 self-center'} />
      <div className="pl-4 text-small font-normal">Link copied to clipboard!</div>
    </Row>
  )
}
