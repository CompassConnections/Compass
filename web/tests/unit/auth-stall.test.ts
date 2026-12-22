import {type User as FirebaseUser} from 'firebase/auth'
import {AUTH_SILENT_MS, AUTH_STALL_GRACE_MS, watchAuthStall} from 'web/lib/firebase/auth-stall'

const member = {uid: 'me'} as FirebaseUser

describe('watchAuthStall', () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it('hands over the user Firebase holds once no listener has answered within the grace', () => {
    const auth: {currentUser: FirebaseUser | null} = {currentUser: null}
    const onStalledUser = jest.fn()
    watchAuthStall(auth, onStalledUser)

    jest.advanceTimersByTime(1000)
    auth.currentUser = member
    jest.advanceTimersByTime(AUTH_STALL_GRACE_MS - 100)
    expect(onStalledUser).not.toHaveBeenCalled()

    jest.advanceTimersByTime(700)
    expect(onStalledUser).toHaveBeenCalledWith(member)

    jest.advanceTimersByTime(60_000)
    expect(onStalledUser).toHaveBeenCalledTimes(1)
  })

  it('says nothing once stopped, which is what a listener answering does', () => {
    const auth = {currentUser: member}
    const onStalledUser = jest.fn()
    const stop = watchAuthStall(auth, onStalledUser)

    jest.advanceTimersByTime(600)
    stop()
    jest.advanceTimersByTime(60_000)

    expect(onStalledUser).not.toHaveBeenCalled()
  })

  it('reports once when Firebase has given neither an answer nor a user', () => {
    const onStalledUser = jest.fn()
    const onSilent = jest.fn()
    watchAuthStall({currentUser: null}, onStalledUser, onSilent)

    jest.advanceTimersByTime(AUTH_SILENT_MS - 1000)
    expect(onSilent).not.toHaveBeenCalled()

    jest.advanceTimersByTime(60_000)
    expect(onSilent).toHaveBeenCalledTimes(1)
    expect(onSilent).toHaveBeenCalledWith(AUTH_SILENT_MS, AUTH_SILENT_MS)
    expect(onStalledUser).not.toHaveBeenCalled()
  })

  describe('on a page that is not in view the whole time', () => {
    const page = {visibilityState: 'visible'}
    beforeEach(() => {
      page.visibilityState = 'visible'
      ;(globalThis as {document?: unknown}).document = page
    })
    afterEach(() => {
      delete (globalThis as {document?: unknown}).document
    })

    it('does not count the time out of view, nor report the moment the page comes back', () => {
      const onSilent = jest.fn()
      watchAuthStall({currentUser: null}, jest.fn(), onSilent)

      // Loaded out of view and shown 30 seconds later, as an in-app browser does.
      page.visibilityState = 'hidden'
      jest.advanceTimersByTime(30_000)
      page.visibilityState = 'visible'
      jest.advanceTimersByTime(AUTH_SILENT_MS - 1000)
      expect(onSilent).not.toHaveBeenCalled()

      jest.advanceTimersByTime(1000)
      expect(onSilent).toHaveBeenCalledTimes(1)
      expect(onSilent).toHaveBeenCalledWith(AUTH_SILENT_MS, 30_000 + AUTH_SILENT_MS)
    })

    it('starts the count again when the page leaves in the middle of it', () => {
      const onSilent = jest.fn()
      watchAuthStall({currentUser: null}, jest.fn(), onSilent)

      jest.advanceTimersByTime(AUTH_SILENT_MS - 1000)
      page.visibilityState = 'hidden'
      jest.advanceTimersByTime(1000)
      page.visibilityState = 'visible'
      jest.advanceTimersByTime(AUTH_SILENT_MS - 1000)
      expect(onSilent).not.toHaveBeenCalled()

      jest.advanceTimersByTime(1000)
      expect(onSilent).toHaveBeenCalledTimes(1)
    })

    it('reads timers that stopped as time out of view, even if the page says it is visible', () => {
      const onSilent = jest.fn()
      watchAuthStall({currentUser: null}, jest.fn(), onSilent)

      jest.advanceTimersByTime(5000)
      // The clock moves and no timer runs: the page was frozen, then shown again.
      jest.setSystemTime(Date.now() + 60_000)
      jest.advanceTimersByTime(AUTH_SILENT_MS - 1000)
      expect(onSilent).not.toHaveBeenCalled()

      jest.advanceTimersByTime(2000)
      expect(onSilent).toHaveBeenCalledTimes(1)
    })
  })
})
