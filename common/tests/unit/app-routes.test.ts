import {APP_ROUTES, readAppRoutes, topLevelPageNames} from 'common/app-routes'
import {parseVersion} from 'common/app-version'
import {isReservedUsername, RESERVED_PATHS} from 'common/envs/constants'

describe('APP_ROUTES', () => {
  it('names pages as Next does, each with a version', () => {
    for (const [page, version] of Object.entries(APP_ROUTES)) {
      // A leading slash and no trailing one, as `web/lib/util/known-routes.ts` matches them.
      expect([page, page === '/' || /^\/.*[^/]$/.test(page)]).toEqual([page, true])
      expect([page, parseVersion(version) !== undefined]).toEqual([page, true])
    }
  })
})

describe('readAppRoutes', () => {
  it('reads the pages of a response', () => {
    const routes = {'/': '1.1.0', '/forum/[id]': '2.1.0'}
    expect(readAppRoutes({android: {}, ios: {}, routes})).toEqual(routes)
  })

  it('drops an entry that is not a page with a version', () => {
    const routes = {'/forum': '2.1.0', forum: '2.1.0', '/soon': 'next', '/count': 3, '/none': null}
    expect(readAppRoutes({routes})).toEqual({'/forum': '2.1.0'})
  })

  it('is undefined for a response without the list', () => {
    for (const response of [undefined, null, 'x', {}, {routes: null}, {routes: ['/forum']}]) {
      expect(readAppRoutes(response)).toBeUndefined()
    }
  })
})

describe('topLevelPageNames', () => {
  it('is the first literal segment of each page, once', () => {
    const routes = {
      '/': '1.1.0',
      '/[username]': '1.1.0',
      '/about': '1.1.0',
      '/forum': '2.1.0',
      '/forum/[id]': '2.1.0',
      '/admin/blog': '1.44.0',
    }
    expect(topLevelPageNames(routes)).toEqual(['about', 'forum', 'admin'])
  })
})

describe('RESERVED_PATHS', () => {
  it('refuses every page name as a username', () => {
    for (const name of topLevelPageNames(APP_ROUTES)) expect(RESERVED_PATHS).toContain(name)
    // Pages that a hand-kept list had missed.
    for (const name of ['forum', 'settings', 'donate', 'news', 'press', 'vote']) {
      expect(RESERVED_PATHS).toContain(name)
    }
  })

  it('keeps the names no page has', () => {
    for (const name of ['', 'api', '_next', 'login', 'discord', 'vegans']) {
      expect(RESERVED_PATHS).toContain(name)
    }
  })

  it('does not reserve the profile page itself', () => {
    expect(RESERVED_PATHS).not.toContain('[username]')
  })
})

describe('isReservedUsername', () => {
  // "Twitch" passed signup while `/Twitch` answered "Page not found": signup compared with case,
  // the profile page without.
  it('refuses a reserved name in any casing', () => {
    for (const name of ['twitch', 'Twitch', 'TWITCH', 'Vegan', 'Help', 'linkaccount']) {
      expect(isReservedUsername(name)).toBe(true)
    }
  })

  it('lets through a name that only contains a reserved one', () => {
    for (const name of ['Twitcher', 'vegan_ada', 'ada']) {
      expect(isReservedUsername(name)).toBe(false)
    }
  })
})
