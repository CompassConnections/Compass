/** @jest-environment jsdom */
import {fireEvent, render, screen, waitFor} from '@testing-library/react'
import {PrivateUser} from 'common/user'
import {createElement} from 'react'
import {blockWallFor, ProfileBlockWall} from 'web/components/profile/profile-block-wall'
import {api} from 'web/lib/api'

jest.mock('web/lib/api', () => ({api: jest.fn()}))
jest.mock('web/hooks/use-profiles', () => ({
  invalidateProfilesCache: jest.fn(),
  removeProfileFromCache: jest.fn(),
}))
jest.mock('web/lib/service/analytics', () => ({
  withTracking: (fn: () => Promise<void>) => () => fn().catch(() => {}),
}))
jest.mock('web/lib/locale', () => ({
  useT: () => (_key: string, fallback: string, vars?: Record<string, string>) =>
    fallback.replace(/\{(\w+)\}/g, (_m, k) => vars?.[k] ?? ''),
}))

const viewer = (blockedUserIds: string[], blockedByUserIds: string[]) =>
  ({blockedUserIds, blockedByUserIds}) as PrivateUser

describe('blockWallFor', () => {
  it('draws no wall when no block stands between the two', () => {
    expect(blockWallFor(viewer([], []), 'other', false)).toBeUndefined()
    expect(blockWallFor(viewer(['someone'], ['else']), 'other', false)).toBeUndefined()
  })

  it('draws no wall before the reader is known', () => {
    expect(blockWallFor(undefined, 'other', false)).toBeUndefined()
    expect(blockWallFor(null, 'other', false)).toBeUndefined()
  })

  it('names the block the reader made', () => {
    expect(blockWallFor(viewer(['other'], []), 'other', false)).toBe('by-viewer')
  })

  it('does not name the block the other member made', () => {
    expect(blockWallFor(viewer([], ['other']), 'other', false)).toBe('unavailable')
  })

  it("names the reader's own block when each blocked the other", () => {
    expect(blockWallFor(viewer(['other'], ['other']), 'other', false)).toBe('by-viewer')
  })

  it('draws no wall for an administrator, who is sent the whole profile', () => {
    expect(blockWallFor(viewer(['other'], []), 'other', true)).toBeUndefined()
    expect(blockWallFor(viewer([], ['other']), 'other', true)).toBeUndefined()
  })
})

describe('ProfileBlockWall', () => {
  const user = {id: 'other', name: 'Other'}

  it('says only that the profile is not available to the member who was blocked', () => {
    render(createElement(ProfileBlockWall, {wall: 'unavailable', user}))

    expect(screen.getByText('This profile is not available.')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByText(/block/i)).toBeNull()
  })

  it('offers Unblock to the member who blocked', async () => {
    ;(api as jest.Mock).mockResolvedValue({})
    render(createElement(ProfileBlockWall, {wall: 'by-viewer', user}))

    expect(screen.getByText('You blocked Other.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', {name: 'Unblock'}))

    await waitFor(() => expect(api).toHaveBeenCalledWith('user/by-id/:id/unblock', {id: 'other'}))
  })
})
