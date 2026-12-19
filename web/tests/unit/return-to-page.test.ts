/**
 * @jest-environment jsdom
 */
import {watchReturnToPage} from 'web/lib/util/return-to-page'

const setVisibility = (state: 'visible' | 'hidden') => {
  Object.defineProperty(document, 'visibilityState', {value: state, configurable: true})
  document.dispatchEvent(new Event('visibilitychange'))
}

describe('watchReturnToPage', () => {
  let onReturn: jest.Mock
  let stop: () => void

  beforeEach(() => {
    jest.useFakeTimers()
    setVisibility('visible')
    onReturn = jest.fn()
    stop = watchReturnToPage(onReturn, 1000)
  })

  afterEach(() => {
    stop()
    jest.useRealTimers()
  })

  it('does nothing while the person is away', () => {
    window.dispatchEvent(new Event('blur'))
    jest.advanceTimersByTime(60_000)
    expect(onReturn).not.toHaveBeenCalled()
  })

  it('calls back once the window has had the focus for the delay', () => {
    window.dispatchEvent(new Event('focus'))
    jest.advanceTimersByTime(999)
    expect(onReturn).not.toHaveBeenCalled()
    jest.advanceTimersByTime(1)
    expect(onReturn).toHaveBeenCalledTimes(1)
  })

  it('calls back when the tab is shown again, as on a phone', () => {
    setVisibility('hidden')
    jest.advanceTimersByTime(5000)
    expect(onReturn).not.toHaveBeenCalled()
    setVisibility('visible')
    jest.advanceTimersByTime(1000)
    expect(onReturn).toHaveBeenCalledTimes(1)
  })

  it('calls it off when the person goes back to the popup within the delay', () => {
    window.dispatchEvent(new Event('focus'))
    jest.advanceTimersByTime(500)
    window.dispatchEvent(new Event('blur'))
    jest.advanceTimersByTime(5000)
    expect(onReturn).not.toHaveBeenCalled()
  })

  it('calls back once when focus and visibility both report the return', () => {
    setVisibility('hidden')
    setVisibility('visible')
    window.dispatchEvent(new Event('focus'))
    jest.advanceTimersByTime(5000)
    expect(onReturn).toHaveBeenCalledTimes(1)
  })

  it('stops watching', () => {
    window.dispatchEvent(new Event('focus'))
    stop()
    jest.advanceTimersByTime(5000)
    window.dispatchEvent(new Event('focus'))
    jest.advanceTimersByTime(5000)
    expect(onReturn).not.toHaveBeenCalled()
  })
})
