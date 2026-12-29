import {ComponentProps} from 'react'
import Textarea from 'react-expanding-textarea'
import {Input} from 'web/components/widgets/input'
import {useTypedText} from 'web/hooks/use-typed-text'

/**
 * `Input` and the growing textarea for a free-text answer of the profile form: the letters show as
 * they are typed, and the form is told a moment after the last one (`useTypedText`). Text only:
 * `onChange` must read `e.target.value` and nothing else of the event.
 */
export function TypedInput(
  props: Omit<ComponentProps<typeof Input>, 'value'> & {value: string | undefined | null},
) {
  const {value, onChange, onBlur, ...rest} = props
  return <Input {...rest} {...useTypedText<HTMLInputElement>({value, onChange, onBlur})} />
}

export function TypedTextarea(
  props: Omit<ComponentProps<typeof Textarea>, 'value'> & {value: string | undefined | null},
) {
  const {value, onChange, onBlur, ...rest} = props
  return <Textarea {...rest} {...useTypedText<HTMLTextAreaElement>({value, onChange, onBlur})} />
}
