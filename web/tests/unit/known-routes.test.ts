import {isKnownRoute, isUnknownRoute, matchesPage, pathOfAddress} from 'web/lib/util/known-routes'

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
