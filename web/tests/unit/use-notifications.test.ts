/** @jest-environment jsdom */
import {act, renderHook, waitFor} from '@testing-library/react'
import {logApiError} from 'common/logger'
import {useApiSubscription} from 'web/hooks/use-api-subscription'
import {useGroupedUnseenNotifications} from 'web/hooks/use-notifications'
import {api} from 'web/lib/api'

// `apiRecent` is `api` here: the read kept for a minute is tested in recent-reads.test.ts.
jest.mock('web/lib/api', () => {
  const api = jest.fn()
  return {api, apiRecent: api, forgetRecent: jest.fn()}
})
jest.mock('web/hooks/use-api-subscription', () => ({useApiSubscription: jest.fn()}))
jest.mock('web/lib/locale', () => ({useLocale: () => ({locale: 'en'})}))
jest.mock('common/logger', () => ({
  ...jest.requireActual('common/logger'),
  logApiError: jest.fn(),
}))

const stored = [{id: 'n1', createdTime: 1, sourceType: 'profile_like', isSeen: false}]

describe('useNotifications', () => {
  beforeEach(() => {
    jest.resetAllMocks()
    localStorage.clear()
  })

  it('keeps the list it has when a refetch on reconnect fails, and handles the error', async () => {
    const failure = new TypeError('Load failed (api.compassmeet.com)')
    ;(api as jest.Mock).mockResolvedValueOnce(stored).mockRejectedValueOnce(failure)
    const {result} = renderHook(() => useGroupedUnseenNotifications('member'))
    await waitFor(() => expect(result.current).toHaveLength(1))

    const {onReconnect} = (useApiSubscription as jest.Mock).mock.lastCall[0]
    await act(async () => onReconnect())

    // An unhandled rejection would never reach the logger.
    expect(logApiError).toHaveBeenCalledWith('get-notifications', failure)
    expect(result.current).toHaveLength(1)
  })
})
