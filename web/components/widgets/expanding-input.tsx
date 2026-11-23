import Textarea from 'react-expanding-textarea'
import {fieldBox, fieldFocus, fieldText} from 'web/components/widgets/form-field'
import {cn} from 'web/lib/util/cn'

/** Expanding `<textarea>` with same style as input.tsx */
export const ExpandingInput = (props: Parameters<typeof Textarea>[0]) => {
  const {className, ...rest} = props
  return (
    <Textarea
      className={cn(fieldBox, fieldFocus, fieldText, 'resize-none px-4 leading-loose', className)}
      {...rest}
    />
  )
}
