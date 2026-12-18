/** @jest-environment jsdom */
import {act, renderHook, waitFor} from '@testing-library/react'
import {PrivateUser} from 'common/user'
import {refreshPrivateUser, useWebsocketPrivateUser} from 'web/hooks/use-user'
import {getPrivateUserSafe} from 'web/lib/supabase/users'

jest.mock('web/lib/supabase/users', () => ({
  getPrivateUserSafe: jest.fn(),
  getFullUserById: jest.fn(),
}))
jest.mock('web/hooks/use-api-subscription', () => ({useApiSubscription: jest.fn()}))

const record = (blockedUserIds: string[]) => ({id: 'me', blockedUserIds}) as PrivateUser

describe('refreshPrivateUser', () => {
  beforeEach(() => jest.resetAllMocks())

  it("reads the member's own record again and resolves once it is in", async () => {
    ;(getPrivateUserSafe as jest.Mock).mockResolvedValue(record([]))
    const {result} = renderHook(() => useWebsocketPrivateUser('me'))
    await waitFor(() => expect(result.current).toEqual(record([])))
    ;(getPrivateUserSafe as jest.Mock).mockResolvedValue(record(['other']))
    await act(async () => {
      await refreshPrivateUser()
    })

    expect(result.current).toEqual(record(['other']))
  })

  it('asks for nothing once the member is signed out', async () => {
    ;(getPrivateUserSafe as jest.Mock).mockResolvedValue(record([]))
    const {unmount} = renderHook(() => useWebsocketPrivateUser('me'))
    await waitFor(() => expect(getPrivateUserSafe).toHaveBeenCalledTimes(1))
    unmount()

    await refreshPrivateUser()

    expect(getPrivateUserSafe).toHaveBeenCalledTimes(1)
  })
})
