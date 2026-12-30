/** @jest-environment jsdom */
import {waitFor} from '@testing-library/react'
import {pushWithSlide, slideDirection} from 'web/lib/conversation-slide'

/**
 * The slide between the inbox and a conversation goes around Next's page change: whatever the
 * browser can do, the page must be asked for once, and the direction must leave <html> at the end.
 */

const mockRouter = {asPath: '/messages', push: jest.fn(), prefetch: jest.fn()}
jest.mock('next/router', () => ({
  __esModule: true,
  Router: {events: {on: jest.fn(), off: jest.fn()}},
  default: {
    get asPath() {
      return mockRouter.asPath
    },
    push: (...args: unknown[]) => mockRouter.push(...args),
    prefetch: (...args: unknown[]) => mockRouter.prefetch(...args),
  },
  useRouter: jest.fn(),
}))

type Doc = Document & {startViewTransition?: unknown}

const setReducedMotion = (reduce: boolean) => {
  window.matchMedia = jest.fn().mockReturnValue({matches: reduce}) as any
}

/** A browser with view transitions, whose animation is over when the test calls `end`. */
function mockViewTransitions() {
  let end = () => {}
  const start = jest.fn((update: () => Promise<void>) => {
    void update()
    return {ready: Promise.resolve(), finished: new Promise<void>((resolve) => (end = resolve))}
  })
  ;(document as Doc).startViewTransition = start
  return {start, end: () => end()}
}

beforeEach(() => {
  mockRouter.asPath = '/messages'
  mockRouter.push = jest.fn().mockResolvedValue(true)
  mockRouter.prefetch = jest.fn().mockResolvedValue(undefined)
  delete (document as Doc).startViewTransition
  delete document.documentElement.dataset.conversationNav
  setReducedMotion(false)
})

describe('slideDirection', () => {
  it('slides only between the inbox and a conversation', () => {
    expect(slideDirection('/messages', '/messages/12')).toBe('forward')
    expect(slideDirection('/messages', '/messages/12?decline=1')).toBe('forward')
    expect(slideDirection('/messages/12', '/messages')).toBe('back')
    expect(slideDirection('/messages/12', '/messages/13')).toBeUndefined()
    expect(slideDirection('/alexmorel', '/messages/12')).toBeUndefined()
    expect(slideDirection('/messages/12', '/')).toBeUndefined()
  })
})

describe('pushWithSlide', () => {
  it('opens the page inside the transition, and takes the direction off at the end', async () => {
    const transition = mockViewTransitions()
    pushWithSlide('/messages/12')
    // Waits for each step and not for a fixed delay: the steps are a chain of promises and timers,
    // which a busy machine does not finish in a set number of milliseconds.
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalledTimes(1))
    expect(transition.start).toHaveBeenCalledTimes(1)
    expect(document.documentElement.dataset.conversationNav).toBe('forward')
    transition.end()
    await waitFor(() => expect(document.documentElement.dataset.conversationNav).toBeUndefined())
    expect(mockRouter.push).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['without view transitions', () => undefined],
    [
      'with reduced motion',
      () => {
        mockViewTransitions()
        setReducedMotion(true)
      },
    ],
    [
      'from another page',
      () => {
        mockViewTransitions()
        mockRouter.asPath = '/alexmorel'
      },
    ],
  ])('opens the page at once %s', (_, arrange) => {
    arrange()
    pushWithSlide('/messages/12')
    expect(mockRouter.push).toHaveBeenCalledTimes(1)
    expect(document.documentElement.dataset.conversationNav).toBeUndefined()
  })

  it('opens the page without the slide when its code is slow to load', async () => {
    const transition = mockViewTransitions()
    mockRouter.prefetch = jest.fn(() => new Promise(() => {}))
    pushWithSlide('/messages/12')
    await new Promise((resolve) => setTimeout(resolve, 250))
    expect(transition.start).not.toHaveBeenCalled()
    expect(mockRouter.push).toHaveBeenCalledTimes(1)
  })

  it('opens only the last of two conversations asked for in a row', async () => {
    mockViewTransitions()
    pushWithSlide('/messages/12')
    pushWithSlide('/messages/13')
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalled())
    // A moment more, in which the first one would open too if it were going to.
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(mockRouter.push.mock.calls).toEqual([['/messages/13']])
  })
})
