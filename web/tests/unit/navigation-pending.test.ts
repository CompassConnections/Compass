/** @jest-environment jsdom */
import {act, renderHook} from '@testing-library/react'
import {Router} from 'next/router'
import {
  pathOf,
  showsOwnNavigationFeedback,
  useLeavingPage,
  usePendingNavigation,
} from 'web/lib/navigation-pending'

// What the bottom bar and the line at the top of the screen read: the page change in progress, from
// Next's own events. A page took up to two seconds to arrive on a phone with nothing on screen
// saying the tap was taken, so the two must hear of a page change the moment it starts and let go
// the moment it ends, whichever way it ends.
describe('usePendingNavigation', () => {
  const emit = (
    event: 'routeChangeStart' | 'routeChangeComplete' | 'routeChangeError',
    ...args: unknown[]
  ) => act(() => Router.events.emit(event, ...args))

  it('holds the page being opened from its start to its arrival', () => {
    const {result} = renderHook(() => usePendingNavigation())
    expect(result.current).toBeUndefined()

    emit('routeChangeStart', '/messages?x=1', {shallow: false})
    expect(result.current).toEqual({url: '/messages?x=1', ownFeedback: false})

    emit('routeChangeComplete', '/messages?x=1', {shallow: false})
    expect(result.current).toBeUndefined()
  })

  it('lets go when the page change fails or is replaced', () => {
    const {result} = renderHook(() => usePendingNavigation())
    emit('routeChangeStart', '/messages', {shallow: false})
    // Next reports the page change it gives up before starting the one that replaces it.
    emit('routeChangeError', new Error('cancelled'), '/messages', {shallow: false})
    expect(result.current).toBeUndefined()
    emit('routeChangeStart', '/notifications', {shallow: false})
    expect(result.current?.url).toBe('/notifications')
    emit('routeChangeComplete', '/notifications', {shallow: false})
  })

  it('ignores a change that stays on the page', () => {
    const {result} = renderHook(() => usePendingNavigation())
    emit('routeChangeStart', '/?age=30', {shallow: true})
    expect(result.current).toBeUndefined()
  })

  it('marks the page change of something that shows its own wait, and only that one', () => {
    const {result} = renderHook(() => usePendingNavigation())
    showsOwnNavigationFeedback()
    emit('routeChangeStart', '/maud', {shallow: false})
    expect(result.current).toEqual({url: '/maud', ownFeedback: true})
    emit('routeChangeComplete', '/maud', {shallow: false})

    emit('routeChangeStart', '/messages', {shallow: false})
    expect(result.current).toEqual({url: '/messages', ownFeedback: false})
    emit('routeChangeComplete', '/messages', {shallow: false})
  })

  it('gives the path of an address without its query and hash', () => {
    expect(pathOf('/messages/12?x=1#top')).toBe('/messages/12')
    expect(pathOf('/profile#diet-details')).toBe('/profile')
  })
})

// The Back button asks for its page by a call, and the page change starts a moment after the
// click: the press is held across that gap, and let go when the page change ends or never comes.
describe('useLeavingPage', () => {
  const emit = (
    event: 'routeChangeStart' | 'routeChangeComplete' | 'routeChangeError',
    ...args: unknown[]
  ) => act(() => Router.events.emit(event, ...args))

  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it('holds the press from the tap until the page asked for is drawn', () => {
    const {result} = renderHook(() => useLeavingPage('/messages/12?decline=1'))
    expect(result.current.leaving).toBe(false)

    act(() => result.current.leave())
    // Before Next has started the page change.
    expect(result.current.leaving).toBe(true)

    emit('routeChangeStart', '/messages', {shallow: false})
    // Well past the second a press waits for a page change to start.
    act(() => void jest.advanceTimersByTime(5000))
    expect(result.current.leaving).toBe(true)

    emit('routeChangeComplete', '/messages', {shallow: false})
    expect(result.current.leaving).toBe(false)
  })

  it('lets go when the page change fails', () => {
    const {result} = renderHook(() => useLeavingPage('/messages/12?decline=1'))
    act(() => result.current.leave())
    emit('routeChangeStart', '/messages', {shallow: false})
    emit('routeChangeError', new Error('cancelled'), '/messages', {shallow: false})
    expect(result.current.leaving).toBe(false)
  })

  it('lets go after a second when no page change starts', () => {
    const {result} = renderHook(() => useLeavingPage('/messages/12?decline=1'))
    act(() => result.current.leave())
    act(() => void jest.advanceTimersByTime(900))
    expect(result.current.leaving).toBe(true)
    act(() => void jest.advanceTimersByTime(200))
    expect(result.current.leaving).toBe(false)
  })

  it('remembers the press when the button is drawn anew', () => {
    // The app always has a reader (the line at the top), which keeps the store alive.
    renderHook(() => usePendingNavigation())
    const first = renderHook(() => useLeavingPage('/messages/12?decline=1'))
    act(() => first.result.current.leave())
    emit('routeChangeStart', '/messages', {shallow: false})
    first.unmount()

    // Same page, whose address lost its query meanwhile.
    const second = renderHook(() => useLeavingPage('/messages/12'))
    expect(second.result.current.leaving).toBe(true)
    emit('routeChangeComplete', '/messages', {shallow: false})
    expect(second.result.current.leaving).toBe(false)
  })

  it('does not light the Back button of the page that arrives', () => {
    const {result} = renderHook(() => useLeavingPage('/messages/12'))
    act(() => result.current.leave())
    emit('routeChangeStart', '/maud', {shallow: false})
    // Drawn before Next says the page change is over.
    const arriving = renderHook(() => useLeavingPage('/maud'))
    expect(arriving.result.current.leaving).toBe(false)
    expect(result.current.leaving).toBe(true)
    emit('routeChangeComplete', '/maud', {shallow: false})
  })

  it('waits for the page change already on its way at a second press', () => {
    const {result} = renderHook(() => useLeavingPage('/messages/12?decline=1'))
    act(() => result.current.leave())
    emit('routeChangeStart', '/messages', {shallow: false})
    act(() => result.current.leave())
    act(() => void jest.advanceTimersByTime(5000))
    expect(result.current.leaving).toBe(true)
    emit('routeChangeComplete', '/messages', {shallow: false})
    expect(result.current.leaving).toBe(false)
  })

  it('holds a second press as it held the first', () => {
    const {result} = renderHook(() => useLeavingPage('/messages/12?decline=1'))
    act(() => result.current.leave())
    emit('routeChangeStart', '/messages', {shallow: false})
    emit('routeChangeComplete', '/messages', {shallow: false})

    act(() => result.current.leave())
    expect(result.current.leaving).toBe(true)
    emit('routeChangeStart', '/', {shallow: false})
    emit('routeChangeComplete', '/', {shallow: false})
    expect(result.current.leaving).toBe(false)
  })
})
