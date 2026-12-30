/** @jest-environment jsdom */

import {act, renderHook} from '@testing-library/react'
import {useRedirectIfSignedOut} from 'web/hooks/use-redirect-if-signed-out'
import {useUser} from 'web/hooks/use-user'
import {isDeletingAccount, setDeletingAccount, useDeletingAccount} from 'web/lib/account-deletion'

const replace = jest.fn()
jest.mock('next/router', () => ({
  useRouter: () => ({replace, asPath: '/settings'}),
}))
jest.mock('web/hooks/use-user', () => ({useUser: jest.fn()}))

const signedInAs = (user: {id: string} | null | undefined) =>
  (useUser as jest.Mock).mockReturnValue(user)

describe('account deletion in progress', () => {
  afterEach(() => {
    act(() => setDeletingAccount(false))
    replace.mockClear()
  })

  it('tells the pages that draw from it when it starts and ends', () => {
    const {result} = renderHook(() => useDeletingAccount())
    expect(result.current).toBe(false)

    act(() => setDeletingAccount(true))
    expect(result.current).toBe(true)
    expect(isDeletingAccount()).toBe(true)

    act(() => setDeletingAccount(false))
    expect(result.current).toBe(false)
  })

  it('sends a signed-out visitor of a member page to sign in', () => {
    signedInAs(null)
    renderHook(() => useRedirectIfSignedOut())
    expect(replace).toHaveBeenCalledWith('/signin?redirect=/settings')
  })

  it('does not show the sign-in page to someone signed out by deleting their account', () => {
    signedInAs({id: 'me'})
    const {rerender} = renderHook(() => useRedirectIfSignedOut())

    setDeletingAccount(true)
    signedInAs(null)
    rerender()
    expect(replace).not.toHaveBeenCalled()
  })

  it('waits while Firebase has not said who is signed in', () => {
    signedInAs(undefined)
    renderHook(() => useRedirectIfSignedOut())
    expect(replace).not.toHaveBeenCalled()
  })
})
