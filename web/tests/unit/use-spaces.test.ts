/** @jest-environment jsdom */
import {act, renderHook, waitFor} from '@testing-library/react'
import {useSpaces} from 'web/hooks/use-spaces'
import {useUser} from 'web/hooks/use-user'
import {api} from 'web/lib/api'

// `apiRecent` is `api` here: the read kept for a minute is tested in recent-reads.test.ts.
jest.mock('web/lib/api', () => {
  const api = jest.fn()
  return {api, apiRecent: api, forgetRecent: jest.fn()}
})
jest.mock('web/hooks/use-user', () => ({useUser: jest.fn()}))

const answer = {spaces: [], discoverableOutsideSpaces: true}
const signedIn = (id: string) => (useUser as jest.Mock).mockReturnValue({id})

describe('useSpaces', () => {
  beforeEach(() => {
    jest.resetAllMocks()
    localStorage.clear()
  })
  afterEach(() => jest.useRealTimers())

  it('asks nothing while nobody is signed in', async () => {
    ;(useUser as jest.Mock).mockReturnValue(null)
    const {result} = renderHook(() => useSpaces())

    await act(async () => {})

    expect(api).not.toHaveBeenCalled()
    expect(result.current.loaded).toBe(false)
  })

  it('asks for the member who is here, whatever request is still out for someone else', async () => {
    let answerFirst: (data: unknown) => void = () => {}
    ;(api as jest.Mock)
      .mockReturnValueOnce(new Promise((resolve) => (answerFirst = resolve)))
      .mockResolvedValueOnce(answer)
    signedIn('first')
    const {result, rerender} = renderHook(() => useSpaces())
    await waitFor(() => expect(api).toHaveBeenCalledTimes(1))

    signedIn('second')
    rerender()

    await waitFor(() => expect(result.current.loaded).toBe(true))
    expect(api).toHaveBeenCalledTimes(2)
    await act(async () => answerFirst(answer))
  })

  it('stops holding the page when the request fails, and asks again', async () => {
    jest.useFakeTimers()
    ;(api as jest.Mock).mockRejectedValueOnce(new TypeError('Failed to fetch'))
    ;(api as jest.Mock).mockResolvedValueOnce(answer)
    signedIn('third')
    const {result} = renderHook(() => useSpaces())
    expect(result.current.settled).toBe(false)

    await act(async () => {
      await jest.advanceTimersByTimeAsync(0)
    })
    expect(result.current.settled).toBe(true)
    expect(result.current.loaded).toBe(false)

    await act(async () => {
      await jest.advanceTimersByTimeAsync(2000)
    })
    expect(result.current.loaded).toBe(true)
    expect(api).toHaveBeenCalledTimes(2)
  })
})
