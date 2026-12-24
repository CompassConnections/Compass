/** @jest-environment jsdom */

/**
 * `lib/util/hold-selection-lock.ts`: the page is unselectable for as long as a finger rests on
 * something a hold acts on, and not a moment longer. A class left behind would make the whole app
 * unselectable, so what matters most here is that every way a touch ends takes it off.
 */
import {act, createEvent, fireEvent, render} from '@testing-library/react'
import {createElement} from 'react'
import {useLongPressReveal} from 'web/hooks/use-long-press-reveal'
import {HOLDING_PRESS_CLASS, lockSelectionUntilLift} from 'web/lib/util/hold-selection-lock'

jest.mock('web/lib/haptics', () => ({hapticHold: jest.fn()}))

const locked = () => document.documentElement.classList.contains(HOLDING_PRESS_CLASS)

afterEach(() => document.documentElement.classList.remove(HOLDING_PRESS_CLASS))

describe('lockSelectionUntilLift', () => {
  it('marks the page while the finger is down', () => {
    expect(locked()).toBe(false)
    lockSelectionUntilLift()
    expect(locked()).toBe(true)
  })

  it.each(['pointerup', 'pointercancel', 'touchend', 'touchcancel'])('lets go on %s', (type) => {
    lockSelectionUntilLift()
    window.dispatchEvent(new Event(type))
    expect(locked()).toBe(false)
  })

  it('lets go even when the held element stops the event', () => {
    const held = document.createElement('div')
    document.body.appendChild(held)
    held.addEventListener('pointerup', (e) => e.stopPropagation())
    lockSelectionUntilLift()
    held.dispatchEvent(new Event('pointerup', {bubbles: true}))
    expect(locked()).toBe(false)
    held.remove()
  })

  it('stops listening once it has let go', () => {
    lockSelectionUntilLift()
    window.dispatchEvent(new Event('pointerup'))
    // A class another press set must not be taken off by the first press's leftover listener.
    document.documentElement.classList.add(HOLDING_PRESS_CLASS)
    const remove = jest.spyOn(document.documentElement.classList, 'remove')
    window.dispatchEvent(new Event('pointerup'))
    expect(remove).not.toHaveBeenCalled()
    remove.mockRestore()
  })
})

/** Something a hold acts on, with one of its own actions inside, as a card or a chat bubble has. */
function Held() {
  const {containerRef, revealed, handlers} = useLongPressReveal<HTMLDivElement>()
  return createElement(
    'div',
    {ref: containerRef, 'data-testid': 'held', 'data-revealed': revealed, ...handlers},
    'Some text',
    createElement('button', {'data-testid': 'action'}, 'Save'),
  )
}

/** jsdom has no `PointerEvent`, so the event `fireEvent` builds would drop `pointerType`. */
function pointer(type: 'pointerDown' | 'pointerUp' | 'pointerCancel', el: Element, kind: string) {
  const event = createEvent[type](el, {clientX: 10, clientY: 10})
  Object.defineProperty(event, 'pointerType', {value: kind})
  fireEvent(el, event)
}

describe('useLongPressReveal', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it('locks the page from the moment a finger goes down until it lifts, through the hold', () => {
    const {getByTestId} = render(createElement(Held))
    const held = getByTestId('held')
    pointer('pointerDown', held, 'touch')
    expect(locked()).toBe(true)
    act(() => void jest.advanceTimersByTime(500))
    expect(held.dataset.revealed).toBe('true')
    // The finger is still down under the menu the hold opened.
    expect(locked()).toBe(true)
    pointer('pointerUp', held, 'touch')
    expect(locked()).toBe(false)
  })

  it('lets go when the press becomes a scroll', () => {
    const {getByTestId} = render(createElement(Held))
    const held = getByTestId('held')
    pointer('pointerDown', held, 'touch')
    pointer('pointerCancel', held, 'touch')
    expect(locked()).toBe(false)
  })

  it('leaves selection alone for a mouse, and for a press on one of the actions', () => {
    const {getByTestId} = render(createElement(Held))
    pointer('pointerDown', getByTestId('held'), 'mouse')
    expect(locked()).toBe(false)
    pointer('pointerDown', getByTestId('action'), 'touch')
    expect(locked()).toBe(false)
  })
})
