/** @jest-environment jsdom */
import {render} from '@testing-library/react'
import {MIN_BIO_LENGTH} from 'common/constants'
import {createElement} from 'react'
import {BioCharCount} from 'web/components/bio/editable-bio'
import {TopicChip} from 'web/components/messaging/topic-chip'

jest.mock('react-markdown', () => ({__esModule: true, default: () => null}))
jest.mock('web/components/widgets/editor', () => ({
  TextEditor: () => null,
  useTextEditor: jest.fn(),
}))
jest.mock('web/components/widgets/tooltip', () => ({Tooltip: ({children}: any) => children}))
jest.mock('web/lib/locale', () => ({
  useT: () => (_key: string, fallback: string, values: Record<string, unknown>) =>
    fallback.replace(/\{(\w+)\}/g, (_match, name) => String(values?.[name])),
}))

/** Puts `<font>` elements in place of every text node, as a browser's page translation does. */
function translate(root: HTMLElement) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const nodes: Node[] = []
  while (walker.nextNode()) nodes.push(walker.currentNode)
  expect(nodes.length).toBeGreaterThan(0)
  for (const node of nodes) {
    const outer = document.createElement('font')
    const inner = document.createElement('font')
    inner.textContent = `[${node.textContent}]`
    outer.appendChild(inner)
    node.parentNode!.replaceChild(outer, node)
  }
}

// Both check marks were inserted before a text node the translation had taken out. `insertBefore`
// threw, which the error boundary turned into "Something went wrong" (COMPASS-3W).
describe('A check mark on a page the browser has translated', () => {
  it('shows on a topic when it is pressed, and leaves when it is pressed again', () => {
    const chip = (selected: boolean) =>
      createElement(TopicChip, {topic: 'Hiking', selected, onToggle: jest.fn()})
    const {container, rerender} = render(chip(false))
    translate(container)

    rerender(chip(true))
    expect(container.querySelector('svg')).toBeTruthy()
    expect(container.textContent).toBe('[Hiking]')

    rerender(chip(false))
    expect(container.querySelector('svg')).toBeNull()
  })

  it('shows when the bio reaches the minimum, with a count that follows', () => {
    const count = (textLength: number) => createElement(BioCharCount, {textLength})
    const {container, rerender} = render(count(MIN_BIO_LENGTH - 1))
    translate(container)

    rerender(count(MIN_BIO_LENGTH))
    expect(container.querySelector('svg')).toBeTruthy()
    expect(container.textContent).toBe(`Minimum reached:${MIN_BIO_LENGTH} characters`)

    translate(container)
    rerender(count(MIN_BIO_LENGTH - 1))
    expect(container.querySelector('svg')).toBeNull()
    expect(container.textContent).toBe(
      `${MIN_BIO_LENGTH - 1} characters, ${MIN_BIO_LENGTH} minimum`,
    )
  })
})
