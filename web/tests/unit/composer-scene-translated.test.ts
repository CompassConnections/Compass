/** @jest-environment jsdom */
import {render} from '@testing-library/react'
import {createElement} from 'react'
import {ComposerScene} from 'web/components/home/how-it-goes'

// Reached through the uploads of other blocks, and shipped as an ES module that Jest does not load.
jest.mock('nanoid', () => ({nanoid: () => 'id'}))
jest.mock('web/lib/locale', () => ({
  useT: () => (_key: string, fallback: string) => fallback,
  useLocale: () => ({locale: 'en', setLocale: () => {}}),
}))

const samMessage = 'Hello Nora, I read your profile.'
const story = {composerPlaceholder: 'Write to Nora', samMessage} as any

/** Wraps every text node in `<font>` elements, as a browser's page translation does. */
function translatePage(root: HTMLElement) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const nodes: Node[] = []
  while (walker.nextNode()) nodes.push(walker.currentNode)
  for (const node of nodes) {
    const outer = document.createElement('font')
    const inner = document.createElement('font')
    inner.textContent = `[${node.textContent}]`
    outer.appendChild(inner)
    node.parentNode!.replaceChild(outer, node)
  }
}

const scene = (text: string) => createElement(ComposerScene, {story, text})

describe('ComposerScene on a page the browser has translated', () => {
  it('survives the message being unwritten and written again by the scroll', () => {
    const {container, rerender} = render(scene('Hello'))
    translatePage(container)
    expect(container.textContent).toContain('[Hello]')

    // Scrolling back up empties the message. Its text node, already replaced, was taken out here:
    // `removeChild` threw NotFoundError (COMPASS-9P).
    rerender(scene(''))
    expect(container.textContent).not.toContain('Hello')

    rerender(scene(samMessage))
    expect(container.textContent).toContain(samMessage)
  })

  it('hides the caret once the message is whole, and keeps it in the page', () => {
    const {container, rerender} = render(scene('Hello'))
    const caret = container.querySelector('.animate-pulse')!
    expect(caret.classList.contains('inline-block')).toBe(true)

    // Translation may move the caret as well: taking it out would then throw.
    const font = document.createElement('font')
    caret.parentNode!.replaceChild(font, caret)
    font.appendChild(caret)

    rerender(scene(samMessage))
    expect(caret.classList.contains('hidden')).toBe(true)
    expect(caret.classList.contains('inline-block')).toBe(false)
  })
})
