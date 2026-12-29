import {ComponentProps, useLayoutEffect, useRef} from 'react'
import Textarea from 'react-expanding-textarea'
import {useTypedText} from 'web/hooks/use-typed-text'

/**
 * A growing textarea (`react-expanding-textarea`) that is never shorter than its placeholder.
 *
 * The library sizes an empty textarea to its placeholder and a filled one to its text, so a box
 * whose placeholder wraps to several lines shrank on the first keystroke. A fixed `rows` or
 * `min-h-*` cannot fix that at every width: the placeholder is two lines on a desktop and five on a
 * phone. So this measures it instead, at the box's current width, and uses that as the minimum
 * height, again whenever the width changes.
 *
 * The letters show as they are typed and `onChange` is called a moment after the last one
 * (`useTypedText`): the profile form it sits in draws all of itself at each change.
 */
export function PlaceholderSizedTextarea(props: ComponentProps<typeof Textarea>) {
  const ref = useRef<HTMLTextAreaElement | null>(null)
  const {placeholder, value, onChange, onBlur, ...rest} = props
  const typed = useTypedText<HTMLTextAreaElement>({
    value: value as string | undefined,
    onChange,
    onBlur,
  })

  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !placeholder) return

    let lastWidth = -1
    const measure = () => {
      const width = el.offsetWidth
      if (!width || width === lastWidth) return
      lastWidth = width
      // An empty copy with the same classes, laid out off-screen at the same width: its scroll
      // height is what the placeholder needs. Measuring the real box would mean emptying it.
      const probe = el.cloneNode() as HTMLTextAreaElement
      probe.value = ''
      probe.removeAttribute('id')
      probe.setAttribute('aria-hidden', 'true')
      probe.tabIndex = -1
      Object.assign(probe.style, {
        position: 'absolute',
        visibility: 'hidden',
        pointerEvents: 'none',
        width: `${width}px`,
        height: '0',
        minHeight: '0',
        top: '0',
        left: '-9999px',
      })
      el.parentElement?.appendChild(probe)
      const style = getComputedStyle(probe)
      const borders = parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth)
      const height = probe.scrollHeight + borders
      probe.remove()
      el.style.minHeight = `${height}px`
    }

    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [placeholder])

  return <Textarea {...rest} placeholder={placeholder} {...typed} ref={ref} />
}
