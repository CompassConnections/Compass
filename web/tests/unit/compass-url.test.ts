import {compassUrl} from 'web/lib/util/compass-url'

/**
 * What a QR code may point to: Compass in production, on the dev site and on a developer's machine,
 * and nothing else. Each refused case below is a way of writing someone else's address so that it
 * reads as ours.
 */
describe('compassUrl', () => {
  it.each([
    ['https://compassmeet.com/?referrer=alice', 'https://compassmeet.com/?referrer=alice'],
    ['https://www.compassmeet.com/download', 'https://www.compassmeet.com/download'],
    [
      'https://dev.compassmeet.com/vegan?referrer=alice',
      'https://dev.compassmeet.com/vegan?referrer=alice',
    ],
    ['http://localhost:3000/impact', 'http://localhost:3000/impact'],
    ['http://127.0.0.1:3000/', 'http://127.0.0.1:3000/'],
    // Written back as a parser reads it: the host in lower case, the spaces round it gone.
    ['  HTTPS://CompassMeet.com/Alice  ', 'https://compassmeet.com/Alice'],
    ['https://compassmeet.com/?referrer=zoé', 'https://compassmeet.com/?referrer=zo%C3%A9'],
  ])('accepts %s', (input, canonical) => {
    expect(compassUrl(input)).toBe(canonical)
  })

  it.each([
    ['another site', 'https://example.org/?referrer=alice'],
    ['our name as a prefix of theirs', 'https://compassmeet.com.example.org/'],
    ['our name as a suffix of theirs', 'https://notcompassmeet.com/'],
    ['a subdomain that does not exist', 'https://login.compassmeet.com/'],
    ['our name as a user name', 'https://compassmeet.com@example.org/'],
    ['a user name on our own host', 'https://someone@compassmeet.com/'],
    ['our name in the path', 'https://example.org/compassmeet.com'],
    ['our name in the query', 'https://example.org/?next=https://compassmeet.com'],
    ['the deployed site without https', 'http://compassmeet.com/'],
    ['the deployed site on another port', 'https://compassmeet.com:8443/'],
    ['a trailing dot on the host', 'https://compassmeet.com./'],
    ['a script', 'javascript:alert(1)//compassmeet.com'],
    ['a data address', 'data:text/html,compassmeet.com'],
    ['another scheme to our host', 'ftp://compassmeet.com/'],
    ['an address on the local network', 'http://192.168.1.3:3000/'],
    ['a path alone', '/vegan?referrer=alice'],
    ['our host with no scheme', 'compassmeet.com/vegan'],
    ['words', 'not a link'],
    ['nothing', ''],
  ])('refuses %s', (_what, input) => {
    expect(compassUrl(input)).toBeNull()
  })

  it('gives the one reading of an address two parsers split differently', () => {
    expect(compassUrl('https://compassmeet.com\\@example.org')).toBe(
      'https://compassmeet.com/@example.org',
    )
  })
})
