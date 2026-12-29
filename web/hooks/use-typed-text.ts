import {type ChangeEvent, type FocusEvent, useEffect, useRef, useState} from 'react'

/** How long after the last key press the form is told what was typed. Leaving the field tells it at once. */
export const TYPED_TEXT_DELAY_MS = 250

type TextElement = HTMLInputElement | HTMLTextAreaElement

/**
 * A text field of a large form, typed in without drawing the form again at each key press.
 *
 * The profile form keeps every answer in one object and draws all of itself when one changes. With
 * the field's text taken from that object, each letter waited for the whole form before it showed.
 * The bio never did: its editor holds its own text and the form learns of it when the editor loses
 * focus. This does the same for a plain `<input>` or `<textarea>`: the field shows what is typed
 * from its own state, and `onChange` is called `TYPED_TEXT_DELAY_MS` after the last key press, when
 * the field loses focus (so before a click on Save is handled), and when the field goes away.
 *
 * `onChange` gets a change event of the field as before, and reads the text from `e.target.value`.
 * It is called less often, and with the latest text only.
 *
 * A value set from outside (a draft restored, auto-fill, the form rewriting what was typed) is
 * shown, unless typed text is still waiting to be handed over: the typist wins.
 *
 * Spread what it returns on the field: `<textarea {...rest} {...useTypedText({value, onChange, onBlur})} />`.
 */
export function useTypedText<E extends TextElement>(props: {
  value: string | undefined | null
  onChange?: (e: ChangeEvent<E>) => void
  onBlur?: (e: FocusEvent<E>) => void
}) {
  const {value, onBlur} = props
  const [text, setText] = useState(value ?? '')
  const onChange = useRef(props.onChange)
  onChange.current = props.onChange
  // The last change not handed to the form yet, and the timer that will hand it over.
  const waiting = useRef<{event: ChangeEvent<E>; timer: ReturnType<typeof setTimeout>} | null>(null)

  const flush = () => {
    const held = waiting.current
    if (!held) return
    clearTimeout(held.timer)
    waiting.current = null
    onChange.current?.(held.event)
  }

  useEffect(() => {
    if (!waiting.current) setText(value ?? '')
  }, [value])

  // The field goes away (a step of the signup is left): what was typed last is not lost.
  useEffect(() => flush, [])

  return {
    value: text,
    onChange: (e: ChangeEvent<E>) => {
      setText(e.target.value)
      if (waiting.current) clearTimeout(waiting.current.timer)
      waiting.current = {event: e, timer: setTimeout(flush, TYPED_TEXT_DELAY_MS)}
    },
    onBlur: (e: FocusEvent<E>) => {
      flush()
      onBlur?.(e)
    },
  }
}
