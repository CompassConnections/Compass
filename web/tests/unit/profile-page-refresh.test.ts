/** @jest-environment jsdom */
import {renderHook} from '@testing-library/react'
import {refreshOpenProfilePage, useProfilePageRefresher} from 'web/lib/profile-page-refresh'

describe('refreshOpenProfilePage', () => {
  it('has the open profile page read its member again, and waits for it', async () => {
    let done = false
    const refresh = jest.fn(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10))
      done = true
    })
    renderHook(() => useProfilePageRefresher(refresh))

    await refreshOpenProfilePage()

    expect(refresh).toHaveBeenCalledTimes(1)
    expect(done).toBe(true)
  })

  it('calls the page’s latest closure, not the one of its first render', async () => {
    const first = jest.fn(async () => {})
    const second = jest.fn(async () => {})
    const {rerender} = renderHook(({refresh}) => useProfilePageRefresher(refresh), {
      initialProps: {refresh: first},
    })
    rerender({refresh: second})

    await refreshOpenProfilePage()

    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)
  })

  it('does nothing once the page is closed, and a failing page does not fail the button', async () => {
    const refresh = jest.fn(async () => {})
    const {unmount} = renderHook(() => useProfilePageRefresher(refresh))
    unmount()
    await refreshOpenProfilePage()
    expect(refresh).not.toHaveBeenCalled()

    renderHook(() => useProfilePageRefresher(() => Promise.reject(new Error('offline'))))
    await expect(refreshOpenProfilePage()).resolves.toBeDefined()
  })
})
