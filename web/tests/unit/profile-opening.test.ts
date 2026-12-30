/** @jest-environment jsdom */
import {waitFor} from '@testing-library/react'
import Router from 'next/router'
import {closeToCard, openedCard, openFromCard, withCardFields} from 'web/lib/profile-opening'

/**
 * Whatever the browser can do, opening a card must ask for the page once, the full profile must be
 * read once, and nothing of the transition must stay behind.
 */

const mockRouter = {asPath: '/', push: jest.fn(), prefetch: jest.fn(), replace: jest.fn()}
jest.mock('next/router', () => ({
  __esModule: true,
  Router: {events: {on: jest.fn(), off: jest.fn()}},
  default: {
    get asPath() {
      return mockRouter.asPath
    },
    events: {on: jest.fn(), off: jest.fn()},
    push: (...args: unknown[]) => mockRouter.push(...args),
    prefetch: (...args: unknown[]) => mockRouter.prefetch(...args),
    replace: (...args: unknown[]) => mockRouter.replace(...args),
  },
  useRouter: jest.fn(),
}))
const mockApi = jest.fn()
jest.mock('web/lib/api', () => ({
  api: (...args: unknown[]) => mockApi(...args),
  apiRecent: (...args: unknown[]) => mockApi(...args),
}))
jest.mock('web/hooks/use-photo-shapes', () => ({rememberPhotoShape: jest.fn()}))
jest.mock('web/components/profile/opening-profile', () => ({OpeningProfile: () => null}))

const profile = {
  id: 1,
  user_id: 'u1',
  headline: 'Hello',
  pinned_url: 'photo.jpg',
  user: {id: 'u1', username: 'maud', name: 'Maud'},
} as any

type Doc = Document & {startViewTransition?: unknown}
function mockViewTransitions() {
  const start = jest.fn((update: () => void | Promise<void>) => {
    const done = Promise.resolve(update())
    return {ready: done, finished: done}
  })
  ;(document as Doc).startViewTransition = start
  return start
}
// Only before a check that nothing happened: there is no event to wait for. What does happen is
// waited for with `waitFor`.
const settle = () => new Promise((resolve) => setTimeout(resolve, 50))

let card: HTMLElement
beforeEach(() => {
  mockRouter.asPath = '/'
  mockRouter.push = jest.fn().mockResolvedValue(true)
  mockRouter.prefetch = jest.fn().mockResolvedValue(undefined)
  mockRouter.replace = jest.fn().mockResolvedValue(true)
  mockApi.mockReset().mockResolvedValue({profile: {id: 1}})
  window.matchMedia = jest.fn().mockReturnValue({matches: false}) as any
  window.scrollTo = jest.fn() as any
  ;(window as any).CSS = {escape: (s: string) => s}
  delete (document as Doc).startViewTransition
  window.history.replaceState({as: '/'}, '', '/')
  document.body.innerHTML = '<main id="main-content"><div data-profile-card="maud"></div></main>'
  card = document.querySelector('[data-profile-card]')!
  // On screen.
  card.getBoundingClientRect = () =>
    ({left: 10, top: 100, bottom: 300, width: 300, height: 200}) as DOMRect
})

describe('openFromCard', () => {
  it('grows the card into the page once Next has it, asking for the page once', async () => {
    const start = mockViewTransitions()
    let ready = () => {}
    mockRouter.prefetch = jest.fn(() => new Promise<void>((resolve) => (ready = resolve)))
    expect(openFromCard('/maud', profile, card)).toBe(true)
    await settle()
    // Nothing moves, and no page is asked for, until Next has it.
    expect(start).not.toHaveBeenCalled()
    expect(mockRouter.push).not.toHaveBeenCalled()
    ready()
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalled())
    await waitFor(() => expect(document.documentElement.dataset.profileNav).toBeUndefined())
    expect(start).toHaveBeenCalledTimes(1)
    expect(mockRouter.push.mock.calls).toEqual([['/maud']])
    expect(mockApi).toHaveBeenCalledTimes(1)
    expect(card.style.getPropertyValue('view-transition-name')).toBe('')
    expect(document.querySelectorAll('[style*=view-transition-name]')).toHaveLength(0)
  })

  it('leaves the page change to the link without view transitions, or with reduced motion', () => {
    expect(openFromCard('/maud', profile, card)).toBe(false)
    const start = mockViewTransitions()
    window.matchMedia = jest.fn().mockReturnValue({matches: true}) as any
    expect(openFromCard('/maud', profile, card)).toBe(false)
    expect(start).not.toHaveBeenCalled()
    expect(mockRouter.push).not.toHaveBeenCalled()
    // What the card holds still fills the page while it loads.
    expect(openedCard('maud')).toBe(profile)
    expect(openedCard('someoneelse')).toBeUndefined()
  })

  it('opens only the last of two cards tapped in a row', async () => {
    mockViewTransitions()
    openFromCard('/maud', profile, card)
    openFromCard('/ines', {...profile, user: {...profile.user, username: 'ines'}}, card)
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalled())
    // A moment more, in which the first one would open too if it were going to.
    await settle()
    expect(mockRouter.push.mock.calls).toEqual([['/ines']])
  })

  it('gives up when another page is asked for before Next has this one', async () => {
    const start = mockViewTransitions()
    let ready = () => {}
    mockRouter.prefetch = jest.fn(() => new Promise<void>((resolve) => (ready = resolve)))
    const on = Router.events.on as jest.Mock
    on.mockClear()
    openFromCard('/maud', profile, card)
    const [event, leave] = on.mock.calls[0]
    expect(event).toBe('routeChangeStart')
    leave()
    ready()
    await settle()
    expect(start).not.toHaveBeenCalled()
    expect(mockRouter.push).not.toHaveBeenCalled()
  })

  it('opens the page without growing when the card has left the screen', async () => {
    const start = mockViewTransitions()
    card.getBoundingClientRect = () => ({top: -500, bottom: -300, height: 200}) as DOMRect
    openFromCard('/maud', profile, card)
    await waitFor(() => expect(mockRouter.push).toHaveBeenCalled())
    expect(start).not.toHaveBeenCalled()
    expect(mockRouter.push.mock.calls).toEqual([['/maud']])
  })
})

describe('closeToCard', () => {
  it('only takes the way back from the profile to the grid it was opened from', async () => {
    openFromCard('/maud', profile, card)
    mockViewTransitions()
    const navigate = jest.fn().mockResolvedValue(true)
    mockRouter.asPath = '/ines'
    expect(closeToCard('/', navigate)).toBe(false)
    mockRouter.asPath = '/maud'
    expect(closeToCard('/messages', navigate)).toBe(false)
    expect(navigate).not.toHaveBeenCalled()
    expect(closeToCard('/', navigate)).toBe(true)
    await waitFor(() => expect(navigate).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(document.documentElement.dataset.profileNav).toBeUndefined())
  })
})

describe('withCardFields', () => {
  it('fills what the public copy leaves out, and never overrides it', () => {
    const publicCopy = {user_id: 'u1', headline: 'Newer', pinned_url: null}
    expect(withCardFields(publicCopy, profile)).toMatchObject({
      headline: 'Newer',
      pinned_url: 'photo.jpg',
      id: 1,
    })
  })
})
