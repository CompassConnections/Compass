/** @jest-environment jsdom */
import {act, render} from '@testing-library/react'
import {createElement} from 'react'
import {DrawnNearScreen, forgetDrawnSizes} from 'web/components/widgets/drawn-near-screen'

// The people directory keeps every card loaded so far and drew them all when it was opened again:
// 2.5 seconds on a phone for 72 cards. A card that was on the page before is now an empty frame of
// the size it had, and is drawn when it comes near the screen. A card never drawn has no known
// size and is drawn at once: a frame of a guessed height moved the list when it was filled in.

type Entry = {target: Element; isIntersecting: boolean}
let observed: Element[] = []
let notify: (entries: Entry[]) => void = () => {}
let resized: Map<Element, (entries: unknown[]) => void> = new Map()
let frames: (() => void)[] = []
/** The browser's next frame. */
const nextFrame = () => act(() => frames.splice(0).forEach((frame) => frame()))

class FakeIntersectionObserver {
  constructor(callback: (entries: Entry[]) => void) {
    notify = callback
  }
  observe(el: Element) {
    observed.push(el)
  }
  unobserve(el: Element) {
    observed = observed.filter((o) => o !== el)
  }
  disconnect() {}
}
class FakeResizeObserver {
  constructor(private callback: (entries: unknown[]) => void) {}
  observe(el: Element) {
    resized.set(el, this.callback)
  }
  disconnect() {}
}

const item = (props: {eager?: boolean; heightKey?: string} = {}) =>
  createElement(DrawnNearScreen, {
    heightKey: props.heightKey ?? 'medium:1:a',
    eager: props.eager,
    frameClassName: 'frame',
    children: createElement('p', null, 'the card'),
  })

/** jsdom lays nothing out: every element is as wide as this says. */
let width = 358
/** Draws the item once and has it measured, as a first visit of the page does. */
function drawOnce(height: number, key?: string) {
  const first = render(item({heightKey: key}))
  const drawn = first.container.firstElementChild as HTMLElement
  act(() => resized.get(drawn)?.([{borderBoxSize: [{blockSize: height}]}]))
  first.unmount()
}

describe('DrawnNearScreen', () => {
  beforeAll(() => {
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
      configurable: true,
      get: () => width,
    })
  })
  beforeEach(() => {
    observed = []
    resized = new Map()
    frames = []
    globalThis.requestAnimationFrame = (frame) => frames.push(() => frame(0))
    globalThis.cancelAnimationFrame = () => {}
    width = 358
    forgetDrawnSizes()
    ;(globalThis as any).IntersectionObserver = FakeIntersectionObserver
    ;(globalThis as any).ResizeObserver = FakeResizeObserver
  })

  it('draws at once an item that was never on the page', () => {
    const {container} = render(item())
    expect(container.textContent).toBe('the card')
    expect(observed).toHaveLength(0)
  })

  it('shows a frame of the size the item had, until it is near the screen', () => {
    drawOnce(317.28)

    const {container} = render(item())
    const frame = container.firstElementChild as HTMLElement
    expect(container.textContent).toBe('')
    expect(frame.className).toBe('frame')
    expect(frame.style.height).toBe('317.28px')
    expect(frame.getAttribute('aria-hidden')).toBe('true')

    // Still away from the screen: nothing changes.
    act(() => notify([{target: frame, isIntersecting: false}]))
    expect(container.textContent).toBe('')

    // Drawn at the size it had for one frame: a card that settles moves nothing around it.
    act(() => notify([{target: frame, isIntersecting: true}]))
    expect(container.textContent).toBe('the card')
    expect((container.firstElementChild as HTMLElement).style.height).toBe('317.28px')
    expect(observed).toHaveLength(0)

    nextFrame()
    expect((container.firstElementChild as HTMLElement).style.height).toBe('')
  })

  it('draws an eager item with the page, at the size it had for one frame', () => {
    drawOnce(317)
    const {container} = render(item({eager: true}))
    expect(container.textContent).toBe('the card')
    expect((container.firstElementChild as HTMLElement).style.height).toBe('317px')
    nextFrame()
    expect((container.firstElementChild as HTMLElement).style.height).toBe('')
  })

  it('keeps the whole height where the browser gives no exact one', () => {
    const first = render(item())
    const drawn = first.container.firstElementChild as HTMLElement
    Object.defineProperty(drawn, 'offsetHeight', {value: 300})
    act(() => resized.get(drawn)?.([{}]))
    first.unmount()
    const {container} = render(item())
    expect((container.firstElementChild as HTMLElement).style.height).toBe('300px')
  })

  it('draws the item when the list is not as wide as it was', () => {
    drawOnce(317)
    width = 720
    const {container} = render(item())
    expect(container.textContent).toBe('the card')
    expect((container.firstElementChild as HTMLElement).style.height).toBe('')
    expect(observed).toHaveLength(0)
  })

  it('keeps one size per item', () => {
    drawOnce(317, 'medium:1:a')
    const other = render(item({heightKey: 'medium:1:b'}))
    expect(other.container.textContent).toBe('the card')
  })

  it('does not keep the size of a hidden page', () => {
    drawOnce(0)
    const {container} = render(item())
    expect(container.textContent).toBe('the card')
  })

  it('draws everything where the browser cannot tell what is near the screen', () => {
    drawOnce(317)
    delete (globalThis as any).IntersectionObserver
    const {container} = render(item())
    expect(container.textContent).toBe('the card')
  })
})
