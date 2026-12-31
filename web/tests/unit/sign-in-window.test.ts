/** @jest-environment jsdom */
import {type Auth} from 'firebase/auth'

const mockInitialize = jest.fn()

jest.mock('firebase/auth', () => ({
  browserPopupRedirectResolver: class {
    _initialize(auth: unknown) {
      return mockInitialize(this, auth)
    }
  },
}))

const auth = {} as Auth
const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

/** What Firebase does with a resolver it is given. */
const firebaseInstance = (resolver: unknown) => new (resolver as new () => object)()

describe('the sign-in window', () => {
  let window: typeof import('web/lib/firebase/sign-in-window')

  beforeEach(async () => {
    mockInitialize.mockReset().mockResolvedValue(undefined)
    jest.resetModules()
    window = await import('web/lib/firebase/sign-in-window')
  })

  it('loads nothing until asked to', async () => {
    firebaseInstance(window.signInWindowResolver())
    await settle()
    expect(mockInitialize).not.toHaveBeenCalled()
  })

  it('preloads the very instance Firebase opens the window with', async () => {
    window.preloadSignInWindow(auth)
    await settle()
    expect(mockInitialize).toHaveBeenCalledTimes(1)
    const [preloaded, given] = mockInitialize.mock.calls[0]
    expect(given).toBe(auth)
    expect(firebaseInstance(window.signInWindowResolver())).toBe(preloaded)
  })

  it('uses the instance Firebase made, when Firebase came first', async () => {
    const made = firebaseInstance(window.signInWindowResolver())
    window.preloadSignInWindow(auth)
    await settle()
    expect(mockInitialize.mock.calls[0][0]).toBe(made)
  })

  it('leaves a failed preload alone', async () => {
    mockInitialize.mockRejectedValue(new Error('blocked'))
    expect(() => window.preloadSignInWindow(auth)).not.toThrow()
    await settle()
  })
})
