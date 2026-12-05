import {
  isKnownRoute,
  isRouteFromNewerRelease,
  isUnknownRoute,
  matchesPage,
  pathOfAddress,
  resolvePage,
} from 'web/lib/util/known-routes'

// A slice of `__BUILD_MANIFEST.sortedPages` from a static export, plus the catch-alls Next allows.
const PAGES = [
  '/',
  '/404',
  '/_app',
  '/_error',
  '/[username]',
  '/about',
  '/alerts/[id]',
  '/blog',
  '/blog/[slug]',
  '/docs/[...slug]',
  '/help/[[...topic]]',
  '/messages/[channelId]',
]

describe('pathOfAddress', () => {
  it('drops the query, the hash, a trailing slash and .html', () => {
    expect(pathOfAddress('/about?x=1#top')).toBe('/about')
    expect(pathOfAddress('/about/')).toBe('/about')
    expect(pathOfAddress('/about.html')).toBe('/about')
    expect(pathOfAddress('/index.html')).toBe('/')
    expect(pathOfAddress('')).toBe('/')
  })

  it('decodes, and survives a malformed escape', () => {
    expect(pathOfAddress('/caf%C3%A9')).toBe('/café')
    expect(pathOfAddress('/%E0%A4%A')).toBe('/%E0%A4%A')
  })
})

describe('matchesPage', () => {
  it('matches static and dynamic segments', () => {
    expect(matchesPage('/', '/')).toBe(true)
    expect(matchesPage('/about', '/about')).toBe(true)
    expect(matchesPage('/ada', '/[username]')).toBe(true)
    expect(matchesPage('/blog/a-post', '/blog/[slug]')).toBe(true)
    expect(matchesPage('/blog/a-post/more', '/blog/[slug]')).toBe(false)
    expect(matchesPage('/impact/members', '/')).toBe(false)
  })

  it('matches catch-alls', () => {
    expect(matchesPage('/docs/a/b', '/docs/[...slug]')).toBe(true)
    expect(matchesPage('/docs', '/docs/[...slug]')).toBe(false)
    expect(matchesPage('/help', '/help/[[...topic]]')).toBe(true)
    expect(matchesPage('/help/a/b', '/help/[[...topic]]')).toBe(true)
  })
})

describe('isUnknownRoute', () => {
  it('is false when the page shown serves the address', () => {
    expect(isUnknownRoute('/about', '/about', PAGES)).toBe(false)
    // A single unknown segment lands on the profile page, which says itself whether that member exists.
    expect(isUnknownRoute('/vegan', '/[username]', PAGES)).toBe(false)
  })

  it('flags a deeper path the shell answered with the home page', () => {
    expect(isUnknownRoute('/impact/members', '/', PAGES)).toBe(true)
    expect(isUnknownRoute('/blog/a/b', '/', PAGES)).toBe(true)
  })

  it('leaves alone a known page the shell answered with the home page', () => {
    // Android serves index.html for every extension-less path, so a reload of /about shows home;
    // that is not a missing page.
    expect(isUnknownRoute('/about', '/', PAGES)).toBe(false)
    expect(isUnknownRoute('/ada', '/', PAGES)).toBe(false)
    expect(isUnknownRoute('/messages/12', '/', PAGES)).toBe(false)
  })

  it('does not count Next internals as pages', () => {
    expect(
      isUnknownRoute(
        '/_app',
        '/',
        PAGES.filter((p) => p !== '/[username]'),
      ),
    ).toBe(true)
  })

  it('cannot tell without the page list, and then says no', () => {
    expect(isUnknownRoute('/impact/members', '/', undefined)).toBe(false)
    expect(isUnknownRoute('/impact/members', '/', [])).toBe(false)
    expect(isUnknownRoute('/impact/members', '/', 'nope')).toBe(false)
  })
})

describe('isKnownRoute', () => {
  it('says whether a page of the build serves the address', () => {
    expect(isKnownRoute('/blog/a-post', PAGES)).toBe(true)
    expect(isKnownRoute('/impact/members', PAGES)).toBe(false)
  })

  it('is undefined without the page list', () => {
    expect(isKnownRoute('/impact/members', undefined)).toBeUndefined()
  })
})

describe('resolvePage', () => {
  it('prefers a literal page over a dynamic one, as Next does', () => {
    expect(resolvePage('/about', PAGES)).toBe('/about')
    expect(resolvePage('/ada', PAGES)).toBe('/[username]')
    expect(resolvePage('/blog', PAGES)).toBe('/blog')
    expect(resolvePage('/blog/a-post', PAGES)).toBe('/blog/[slug]')
    // Whatever the order of the list.
    expect(resolvePage('/about', [...PAGES].reverse())).toBe('/about')
  })

  it('prefers a dynamic page over a catch-all', () => {
    const pages = ['/[[...all]]', '/[...rest]', '/[username]', '/docs/[...slug]', '/docs/[id]']
    expect(resolvePage('/ada', pages)).toBe('/[username]')
    expect(resolvePage('/docs/a', pages)).toBe('/docs/[id]')
    expect(resolvePage('/docs/a/b', pages)).toBe('/docs/[...slug]')
    expect(resolvePage('/x/y', pages)).toBe('/[...rest]')
    expect(resolvePage('/', pages)).toBe('/[[...all]]')
  })

  it('is undefined when no page serves the address, and skips Next internals', () => {
    expect(resolvePage('/impact/members', PAGES)).toBeUndefined()
    expect(resolvePage('/_app', ['/_app'])).toBeUndefined()
  })
})

describe('isRouteFromNewerRelease', () => {
  // The pages the API lists, each with the version it first shipped in.
  const ROUTES = {
    '/': '1.1.0',
    '/[username]': '1.1.0',
    '/blog/[slug]': '1.44.0',
    '/vegan': '2.0.0',
    '/forum': '2.1.0',
    '/forum/[id]': '2.1.0',
    '/circles/[id]': '2.2.0',
  }

  it('is true for a page added after the installed version', () => {
    expect(isRouteFromNewerRelease('/forum', ROUTES, '2.0.0', '2.1.0')).toBe(true)
    expect(isRouteFromNewerRelease('/forum/12?reply=3#top', ROUTES, '2.0.0', '2.1.0')).toBe(true)
    // One segment: this app shows `/[username]` for it, the newer one has the page itself.
    expect(isRouteFromNewerRelease('/vegan', ROUTES, '1.48.0', '2.1.0')).toBe(true)
  })

  it('is false for an address no version serves', () => {
    expect(isRouteFromNewerRelease('/forum/12/edit', ROUTES, '2.0.0', '2.1.0')).toBe(false)
    expect(isRouteFromNewerRelease('/impact/no-such-page', ROUTES, '2.0.0', '2.1.0')).toBe(false)
  })

  it('is false when the newest release shows a page this app already has', () => {
    // A deleted member, a missing post: updating would show the same not-found page.
    expect(isRouteFromNewerRelease('/someone-deleted', ROUTES, '2.0.0', '2.1.0')).toBe(false)
    expect(isRouteFromNewerRelease('/blog/no-such-post', ROUTES, '2.0.0', '2.1.0')).toBe(false)
  })

  it('is false for a page the store does not offer yet', () => {
    // On `main` for 2.2.0, while the store is at 2.1.0: there is nothing to install.
    expect(isRouteFromNewerRelease('/circles/4', ROUTES, '2.0.0', '2.1.0')).toBe(false)
    expect(isRouteFromNewerRelease('/circles/4', ROUTES, '2.0.0', '2.2.0')).toBe(true)
    // Until then the address is whatever the released pages make of it.
    expect(isRouteFromNewerRelease('/forum', ROUTES, '1.48.0', '2.0.0')).toBe(false)
  })

  it('is false in an app that has the page', () => {
    expect(isRouteFromNewerRelease('/forum', ROUTES, '2.1.0', '2.1.0')).toBe(false)
    expect(isRouteFromNewerRelease('/forum', ROUTES, '2.2.0', '2.1.0')).toBe(false)
  })

  it('is false when it cannot tell', () => {
    expect(isRouteFromNewerRelease('/forum', undefined, '2.0.0', '2.1.0')).toBe(false)
    expect(isRouteFromNewerRelease('/forum', {}, '2.0.0', '2.1.0')).toBe(false)
    expect(isRouteFromNewerRelease('/forum', ROUTES, undefined, '2.1.0')).toBe(false)
    expect(isRouteFromNewerRelease('/forum', ROUTES, '2.0.0', undefined)).toBe(false)
  })
})
