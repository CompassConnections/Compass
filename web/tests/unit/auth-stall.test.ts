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
    expect(onStalledUser).not.toHaveBeenCalled()
  })
})
