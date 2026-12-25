import {
  cleanSignupSource,
  MAX_SIGNUP_SOURCE_LENGTH,
  readSignupSource,
  referringHostOf,
} from 'common/signup-source'

/**
 * Where a new member came from (common/src/signup-source.ts). What these pin: the values are
 * comparable (lowercase, cut to length), only the host of the referring page is kept, a page of
 * Compass itself is not a referring site, and a visit that says nothing gives undefined, so nothing
 * is sent or stored for it.
 */
describe('signup source', () => {
  const ownHost = 'www.compassmeet.com'

  describe('readSignupSource', () => {
    it('takes a link with fbclid and no referring page as coming from Facebook', () => {
      expect(
        readSignupSource({search: '?fbclid=IwY2xjawWb189leHRuA2FlbQ', referrer: '', ownHost}),
      ).toEqual({referringHost: 'facebook.com'})
    })

    it('keeps the referring page it was given over fbclid, and never the value of the tag', () => {
      const source = readSignupSource({
        search: '?fbclid=IwY2xjawWb189leHRuA2FlbQ',
        referrer: 'https://l.instagram.com/',
        ownHost,
      })
      expect(source).toEqual({referringHost: 'l.instagram.com'})
      expect(JSON.stringify(source)).not.toContain('IwY2')
    })

    it('reads the utm tags and the referring host of a landing page', () => {
      expect(
        readSignupSource({
          search:
            '?utm_source=EAForum&utm_medium=post&utm_campaign=December-Launch&utm_content=Vegan-Date&referrer=nora',
          referrer: 'https://forum.effectivealtruism.org/posts/abc/some-private-thread?q=dating',
          ownHost,
        }),
      ).toEqual({
        utmSource: 'eaforum',
        utmMedium: 'post',
        utmCampaign: 'december-launch',
        utmContent: 'vegan-date',
        referringHost: 'forum.effectivealtruism.org',
      })
    })

    it('keeps what is there when only one of them is', () => {
      expect(readSignupSource({search: '?utm_source=feed', referrer: '', ownHost})).toEqual({
        utmSource: 'feed',
      })
      expect(
        readSignupSource({search: '', referrer: 'https://www.reddit.com/r/vegan/', ownHost}),
      ).toEqual({referringHost: 'reddit.com'})
    })

    it('gives undefined for a visit that says nothing', () => {
      expect(readSignupSource({search: '', referrer: '', ownHost})).toBeUndefined()
      expect(readSignupSource({search: '?utm_source=%20', referrer: '', ownHost})).toBeUndefined()
      // A page of Compass itself: a reload, or a full-page link from one page to another.
      expect(
        readSignupSource({search: '', referrer: 'https://compassmeet.com/about', ownHost}),
      ).toBeUndefined()
    })

    it('cuts a tag to the longest length the API accepts, so a long link cannot fail a sign-up', () => {
      const source = readSignupSource({
        search: `?utm_source=${'x'.repeat(MAX_SIGNUP_SOURCE_LENGTH + 50)}`,
        referrer: '',
        ownHost,
      })
      expect(source?.utmSource).toHaveLength(MAX_SIGNUP_SOURCE_LENGTH)
    })
  })

  describe('referringHostOf', () => {
    it('keeps the host only, without www', () => {
      expect(referringHostOf('https://WWW.Example.org/a/b?c=d#e', ownHost)).toBe('example.org')
      expect(referringHostOf('http://news.ycombinator.com/item?id=1', ownHost)).toBe(
        'news.ycombinator.com',
      )
    })

    it('does not take Compass for a referring site, with or without www', () => {
      expect(referringHostOf('https://www.compassmeet.com/', 'compassmeet.com')).toBeUndefined()
      expect(
        referringHostOf('https://compassmeet.com/vegan', 'www.compassmeet.com'),
      ).toBeUndefined()
      expect(referringHostOf('http://localhost:3000/', 'localhost')).toBeUndefined()
    })

    it('keeps the package of the Android app a link was opened from', () => {
      expect(referringHostOf('android-app://com.reddit.frontpage/', ownHost)).toBe(
        'com.reddit.frontpage',
      )
    })

    it('gives undefined for no referrer or one that is not a site', () => {
      expect(referringHostOf('', ownHost)).toBeUndefined()
      expect(referringHostOf('not a url', ownHost)).toBeUndefined()
      expect(referringHostOf('about:blank', ownHost)).toBeUndefined()
      expect(referringHostOf('file:///home/nora/page.html', ownHost)).toBeUndefined()
    })
  })

  describe('cleanSignupSource', () => {
    it('keeps only the known fields of what the device gave back, whatever it holds', () => {
      expect(
        cleanSignupSource({
          utmSource: ' Feed ',
          referringHost: 42,
          somethingElse: 'x',
          utmMedium: '',
        }),
      ).toEqual({utmSource: 'feed'})
    })

    it('gives undefined for anything that is not a source', () => {
      expect(cleanSignupSource(null)).toBeUndefined()
      expect(cleanSignupSource('eaforum')).toBeUndefined()
      expect(cleanSignupSource({})).toBeUndefined()
      expect(cleanSignupSource({other: 'x'})).toBeUndefined()
    })
  })
})
