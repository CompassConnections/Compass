import {MAX_DESCRIPTION_LENGTH} from 'common/envs/constants'
import {ComponentProps, useLayoutEffect, useRef} from 'react'
import Textarea from 'react-expanding-textarea'
import {fieldMaxHeight, fieldTextareaAuto} from 'web/components/widgets/form-field'
import {useTypedText} from 'web/hooks/use-typed-text'
import {cn} from 'web/lib/util/cn'

/**
 * A plain-text answer that may run as long as a bio: "Why I'm vegan", "Why I take doing good
 * seriously". It behaves as the bio's editor does, from the same two constants: it takes
 * `MAX_DESCRIPTION_LENGTH` characters, and it grows with what is typed up to `fieldMaxHeight`, then
 * scrolls inside itself. (`react-expanding-textarea` reads the computed `max-height` and turns the
 * box's own scrolling on once the text passes it.)
 *
 * A caller's `className` sets the starting height (`min-h-20`); `maxLength` can still be lowered.
 * Controlled only (`value`): the effect below follows the text through it.
 *
 * The letters show as they are typed and `onChange` is called a moment after the last one
 * (`useTypedText`): these boxes sit in the profile form, which draws all of itself at each change.
 */
export function LongTextarea(props: ComponentProps<typeof Textarea>) {
  const {className, value, onChange, onBlur, ...rest} = props
  const typed = useTypedText<HTMLTextAreaElement>({
    value: value as string | undefined,
    onChange,
    onBlur,
  })
  const ref = useRef<HTMLTextAreaElement | null>(null)

  // Once the box is at its cap, the browser scrolls it only as far as the caret's line, which leaves
  // the line being typed sitting on the bottom border with the field's padding out of sight under it.
  // While the caret is at the end of the text, scroll to the very end, padding included. This runs
  // after the library has resized the box (a child's layout effects run before its parent's).
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || document.activeElement !== el) return
    if (el.selectionEnd === el.value.length) el.scrollTop = el.scrollHeight
  }, [typed.value])

  return (
    <Textarea
      maxLength={MAX_DESCRIPTION_LENGTH}
      className={cn(fieldTextareaAuto, fieldMaxHeight, className)}
      {...rest}
      {...typed}
      ref={ref}
    />
  )
}
