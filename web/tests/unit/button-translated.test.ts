/** @jest-environment jsdom */
import {render} from '@testing-library/react'
import {createElement} from 'react'
import {Button} from 'web/components/buttons/button'

/**
 * What a browser's page translation does to a label: the text node React made is taken out and
 * `<font>` elements holding the translated text are put in its place. React still holds the node
 * that left.
 */
function translate(button: HTMLElement, translated: string) {
  const label = Array.from(button.childNodes).find((node) => node.nodeType === Node.TEXT_NODE)
  if (!label) throw new Error('The button has no text node to translate')
  const outer = document.createElement('font')
  const inner = document.createElement('font')
  inner.textContent = translated
  outer.appendChild(inner)
  button.replaceChild(outer, label)
}

describe('Button on a page the browser has translated', () => {
  it('shows its spinner without failing, before the translated label', () => {
    const {container, rerender} = render(createElement(Button, {loading: false}, 'Next'))
    const button = container.querySelector('button')!
    translate(button, 'Tiếp theo')

    // The press that sets `loading`. It threw NotFoundError from `insertBefore`, which the error
    // boundary turned into "Something went wrong" in the middle of signing up (COMPASS-3W).
    expect(() => rerender(createElement(Button, {loading: true}, 'Next'))).not.toThrow()

    const spinner = button.querySelector('[role="status"]')
    expect(spinner).toBeTruthy()
    expect(button.textContent).toBe('Tiếp theo')
    expect(
      spinner!.compareDocumentPosition(button.querySelector('font')!) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()

    expect(() => rerender(createElement(Button, {loading: false}, 'Next'))).not.toThrow()
    expect(button.querySelector('[role="status"]')).toBeNull()
  })
})
