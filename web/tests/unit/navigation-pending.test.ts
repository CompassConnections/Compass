/** @jest-environment jsdom */
import {act, renderHook} from '@testing-library/react'
import {Router} from 'next/router'
import {pathOf, showsOwnNavigationFeedback, usePendingNavigation} from 'web/lib/navigation-pending'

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
