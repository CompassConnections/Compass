import {ChangeEvent, useRef} from 'react'

/**
 * For a native `<select>`: drop focus once an option has been picked with the pointer.
 *
 * A select stays focused after you choose from its list, and browsers count that as `:focus-visible`
 * even when it came from a click, so the focus border lingers on a control you have finished with.
 * Blurring on change clears it. Only for a pick made with the pointer: on the keyboard every arrow
 * key fires `change`, and blurring there would throw the user out of the control mid-choice.
 *
 * Spread the returned handlers on the `<select>`, passing your own `onChange` in.
 */
export function useBlurAfterPick(onChange?: (e: ChangeEvent<HTMLSelectElement>) => void) {
  const byPointer = useRef(false)
  return {
    onPointerDown: () => {
      byPointer.current = true
    },
    onKeyDown: () => {
      byPointer.current = false
    },
    onChange: (e: ChangeEvent<HTMLSelectElement>) => {
      onChange?.(e)
      if (byPointer.current) {
        byPointer.current = false
        e.currentTarget.blur()
      }
    },
  }
}
