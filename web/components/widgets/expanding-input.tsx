import Textarea from 'react-expanding-textarea'
import {cn} from 'web/lib/util/cn'

/** Expanding `<textarea>` with same style as input.tsx */
export const ExpandingInput = (props: Parameters<typeof Textarea>[0]) => {
  const {className, ...rest} = props
  return (
    <Textarea
      className={cn(
        'disabled:bg-surface border-line disabled:border-line disabled:text-fg-subtle bg-surface focus:border-accent focus:ring-focus resize-none rounded-field border px-4  leading-loose shadow-xs transition-colors focus:outline-hidden focus:ring-1 disabled:cursor-not-allowed ',
        className,
      )}
      {...rest}
    />
  )
}
