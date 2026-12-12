/** @jest-environment jsdom */
import {act, renderHook} from '@testing-library/react'
import {useIsOlderThan} from 'web/hooks/use-is-older-than'

const NOW = 1_800_000_000_000
const MINUTE = 60_000

describe('useIsOlderThan', () => {
  beforeEach(() => {
    jest.useFakeTimers()
    jest.setSystemTime(NOW)
  })
  afterEach(() => jest.useRealTimers())

  it('is true at once for a time already that old', () => {
    const {result} = renderHook(() => useIsOlderThan(NOW - MINUTE, MINUTE))
    expect(result.current).toBe(true)
  })

  it('is false for a newer time, and turns true when it gets that old', () => {
    const {result} = renderHook(() => useIsOlderThan(NOW - 20_000, MINUTE))
    expect(result.current).toBe(false)
    act(() => {
      jest.advanceTimersByTime(39_000)
    })
    expect(result.current).toBe(false)
    act(() => {
      jest.advanceTimersByTime(1_000)
    })
    expect(result.current).toBe(true)
  })

  it('follows a time that changes', () => {
    const {result, rerender} = renderHook(({time}) => useIsOlderThan(time, MINUTE), {
      initialProps: {time: NOW - 5 * MINUTE},
    })
    expect(result.current).toBe(true)
    rerender({time: NOW})
    expect(result.current).toBe(false)
    rerender({time: NOW - 2 * MINUTE})
    act(() => {
      jest.advanceTimersByTime(0)
    })
    expect(result.current).toBe(true)
  })
})
