/** @jest-environment jsdom */
import {render, renderHook, waitFor} from '@testing-library/react'
import {type ForumCategory} from 'common/forum'
import {type ProfileSpace} from 'common/spaces'
import {createElement} from 'react'
import {forumCategoryHolds, forumCategoryName} from 'web/components/forum/forum-labels'
import {SpaceLabels} from 'web/components/spaces/space-labels'
import {useSpaces} from 'web/hooks/use-spaces'
import {api} from 'web/lib/api'

// docs/app-updates.md, "Values a build does not know". An installed app keeps the lists it was built
// with and is sent today's values: the 2.1.0 app, which has two spaces, crashed on every page for a
// member of the third (`SPACES[space].href`, 2026-12-13). What reads a value the API sent leaves out
// or names generically the one this build does not have.
// `apiRecent` is `api` here: the read kept for a minute is tested in recent-reads.test.ts.
jest.mock('web/lib/api', () => {
  const api = jest.fn()
  return {api, apiRecent: api, forgetRecent: jest.fn()}
})
jest.mock('web/hooks/use-user', () => ({useUser: () => ({id: 'member1'})}))
jest.mock('web/lib/locale', () => ({
  useT: () => (_key: string, fallback: string) => fallback,
}))
jest.mock('next/link', () => ({
  __esModule: true,
  default: ({children, ...rest}: {href: string; children: unknown}) =>
    createElement('a', rest, children as never),
}))

const t = (_key: string, fallback: string) => fallback
const LATER_SPACE = 'a-space-opened-later'
const membership = (space: string) => ({space, joinedAt: '2026-12-11T00:00:00.000Z'})

describe('a space this build does not have', () => {
  it('is left out of what `useSpaces` returns, membership included', async () => {
    ;(api as jest.Mock).mockResolvedValue({
      discoverableOutsideSpaces: false,
      spaces: [
        {space: 'vegan', canJoin: false, membership: membership('vegan')},
        {space: 'impact', canJoin: false},
        {space: LATER_SPACE, canJoin: false, membership: membership(LATER_SPACE)},
      ],
    })

    const {result} = renderHook(() => useSpaces())
    await waitFor(() => expect(result.current.loaded).toBe(true))

    expect(result.current.spaces.map((s) => s.space)).toEqual(['vegan', 'impact'])
    expect(result.current.memberships.map((m) => m.space)).toEqual(['vegan'])
    // In two spaces on the server, in one as far as this build can draw: that one is their root page.
    expect(result.current.soleSpace).toBe('vegan')
  })

  it('has no label on a profile, beside the labels of the spaces the build has', () => {
    const spaces = [
      {space: 'vegan', paths: [], verified: false},
      {space: LATER_SPACE, paths: [], verified: false},
    ] as unknown as ProfileSpace[]

    const {container} = render(createElement(SpaceLabels, {spaces, linked: true}))

    const links = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href'))
    expect(links).toEqual(['/vegan'])
  })

  it('puts the Verified badge inside the label of the space that verified, beside its link', () => {
    const spaces = [
      {space: 'vegan', paths: [], verified: false},
      {space: 'impact', paths: [], verified: true},
    ] as unknown as ProfileSpace[]

    const {container} = render(createElement(SpaceLabels, {spaces, linked: true}))

    const badges = container.querySelectorAll('[data-testid="space-verified-badge"]')
    expect(badges).toHaveLength(1)
    const link = container.querySelector('[data-testid="space-label-impact"]')
    expect(link?.getAttribute('href')).toBe('/impact')
    // In the same pill as the link, and not inside the link: a tap on it must not navigate.
    expect(link?.parentElement?.contains(badges[0])).toBe(true)
    expect(link?.contains(badges[0])).toBe(false)
    expect(container.querySelector('[data-testid="space-label-vegan"]')?.textContent).toBe(
      'Vegan space',
    )
  })

  it('draws nothing when it is the only one', () => {
    const spaces = [{space: LATER_SPACE, paths: [], verified: false}] as unknown as ProfileSpace[]
    const {container} = render(createElement(SpaceLabels, {spaces, linked: true}))
    expect(container.textContent).toBe('')
  })
})

describe('a forum category this build does not have', () => {
  const later = 'a-wall-opened-later' as ForumCategory

  it('is named from its key, so its threads are listed as any other', () => {
    expect(forumCategoryName(later, t as never)).toBe('A-wall-opened-later')
    expect(forumCategoryHolds(later, t as never)).toBe('')
  })

  it('leaves the categories the build has as they were', () => {
    expect(forumCategoryName('ideas', t as never)).toBe('Ideas')
    expect(forumCategoryName('vegan', t as never)).toBe('Vegan space')
    expect(forumCategoryHolds('ideas', t as never)).not.toBe('')
  })
})
