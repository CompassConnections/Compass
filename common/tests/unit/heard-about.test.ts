import {ELSEWHERE_PLACES} from 'common/elsewhere'
import {
  guessHeardAbout,
  HEARD_ABOUT_OTHER_PLACE,
  HEARD_ABOUT_UNKNOWN_PLACE,
  heardAboutAsksPost,
  heardAboutProps,
  heardAboutSuggestions,
  restoreHeardAbout,
} from 'common/heard-about'

/**
 * "Where did you hear about Compass?" asked in steps (common/src/heard-about.ts): the channel, the
 * group or subreddit, then the post.
 */
describe('heard about', () => {
  describe('heardAboutSuggestions', () => {
    it('suggests the places of /elsewhere on the platform of the channel', () => {
      // Those of /elsewhere first, then the ones suggested here alone.
      expect(heardAboutSuggestions('facebook').map((p) => p.id)).toEqual([
        ...ELSEWHERE_PLACES.filter((p) => p.platform === 'facebook').map((p) => p.id),
        'facebook-so-are-we-still-coviding',
      ])
      expect(heardAboutSuggestions('discord').map((p) => p.name)).toContain('Vegan World')
      // The subreddits of /elsewhere, then those where Compass is posted without being listed there.
      expect(heardAboutSuggestions('reddit').map((p) => p.name)).toEqual([
        'r/VeganDating',
        'r/veganr4r',
        'r/cf4cf',
        'r/cc4cc',
        'r/vegan',
        'r/covidlonghaulers',
        'r/ChronicIllness',
        'r/ZeroCovidCommunity',
        'r/LongCovid',
        'r/mecfs',
      ])
      // A website and a blog are both under "Website or newsletter".
      expect(heardAboutSuggestions('website').map((p) => p.id)).toEqual([
        'dateme-directory',
        'acx-classifieds',
      ])
    })

    it('puts the places of the space they sign up from first, and removes none', () => {
      const all = heardAboutSuggestions('facebook').map((p) => p.id)
      const fromSpace = heardAboutSuggestions('facebook', 'covid-conscious').map((p) => p.id)
      expect(fromSpace.slice(0, 2)).toEqual([
        'facebook-still-coviding-dating',
        'facebook-so-are-we-still-coviding',
      ])
      // The vegan groups follow, in the order of the list.
      expect(fromSpace.slice(2)).toEqual(all.filter((id) => !fromSpace.slice(0, 2).includes(id)))

      // The subreddits that are not on /elsewhere belong to a space too.
      expect(heardAboutSuggestions('reddit', 'covid-conscious').map((p) => p.name)).toEqual([
        'r/cc4cc',
        'r/covidlonghaulers',
        'r/ChronicIllness',
        'r/ZeroCovidCommunity',
        'r/LongCovid',
        'r/mecfs',
        'r/VeganDating',
        'r/veganr4r',
        'r/cf4cf',
        'r/vegan',
      ])
      expect(
        heardAboutSuggestions('reddit', 'vegan')
          .map((p) => p.name)
          .slice(0, 3),
      ).toEqual(['r/VeganDating', 'r/veganr4r', 'r/vegan'])
    })

    it('suggests nothing where the place can only be typed', () => {
      expect(heardAboutSuggestions('friend')).toEqual([])
      expect(heardAboutSuggestions('other')).toEqual([])
    })
  })

  describe('heardAboutAsksPost', () => {
    it('asks which post once a group or a subreddit is named', () => {
      expect(heardAboutAsksPost({channel: 'facebook'})).toBe(false)
      expect(heardAboutAsksPost({channel: 'facebook', placeId: 'facebook-vegan-date'})).toBe(true)
      expect(
        heardAboutAsksPost({channel: 'reddit', placeId: HEARD_ABOUT_OTHER_PLACE, place: 'r/vegan'}),
      ).toBe(true)
    })

    it('does not ask for a place not named, or a channel that holds no posts', () => {
      expect(heardAboutAsksPost({channel: 'facebook', placeId: HEARD_ABOUT_UNKNOWN_PLACE})).toBe(
        false,
      )
      expect(heardAboutAsksPost({channel: 'reddit', placeId: HEARD_ABOUT_OTHER_PLACE})).toBe(false)
      expect(heardAboutAsksPost({channel: 'friend', place: 'Anna'})).toBe(false)
    })
  })

  describe('heardAboutProps', () => {
    it('sends the channel, the name of the suggestion picked and the post', () => {
      expect(
        heardAboutProps({channel: 'facebook', placeId: 'facebook-vegan-date', post: ' a link '}),
      ).toEqual({heardAboutChannel: 'facebook', heardAbout: 'Vegan Date', heardAboutPost: 'a link'})
    })

    it('sends what was typed, under a channel with no suggestion or after "Another one"', () => {
      expect(heardAboutProps({channel: 'friend', place: ' Anna '})).toEqual({
        heardAboutChannel: 'friend',
        heardAbout: 'Anna',
      })
      expect(
        heardAboutProps({channel: 'reddit', placeId: HEARD_ABOUT_OTHER_PLACE, place: 'r/vegan'}),
      ).toEqual({heardAboutChannel: 'reddit', heardAbout: 'r/vegan'})
    })

    it('sends the channel alone for "I don\'t remember", without a post typed before it', () => {
      expect(
        heardAboutProps({
          channel: 'facebook',
          placeId: HEARD_ABOUT_UNKNOWN_PLACE,
          place: 'left over',
          post: 'left over',
        }),
      ).toEqual({heardAboutChannel: 'facebook'})
    })

    it('sends nothing for no answer, or for a guess left as it was', () => {
      expect(heardAboutProps({})).toEqual({})
      expect(heardAboutProps({channel: 'facebook', guessed: true})).toEqual({})
    })
  })

  describe('restoreHeardAbout', () => {
    it('keeps the plain text of an older draft as a place typed under "Elsewhere"', () => {
      expect(restoreHeardAbout('a newsletter')).toEqual({channel: 'other', place: 'a newsletter'})
      expect(restoreHeardAbout('  ')).toEqual({})
    })

    it('reads back the answer, and drops anything else', () => {
      expect(
        restoreHeardAbout({channel: 'reddit', placeId: 'reddit-cf4cf', post: 'x', junk: 1}),
      ).toEqual({channel: 'reddit', placeId: 'reddit-cf4cf', place: undefined, post: 'x'})
      expect(restoreHeardAbout({channel: 'myspace'})).toEqual({})
      expect(restoreHeardAbout(null)).toEqual({})
    })
  })

  describe('guessHeardAbout', () => {
    it('reads the channel from the referring site', () => {
      expect(guessHeardAbout({referringHost: 'm.facebook.com'})).toEqual({
        channel: 'facebook',
        guessed: true,
      })
      expect(guessHeardAbout({referringHost: 'l.facebook.com'})?.channel).toBe('facebook')
      // What Chrome on Android gives for a link opened from the Reddit app.
      expect(guessHeardAbout({referringHost: 'com.reddit.frontpage'})?.channel).toBe('reddit')
      expect(guessHeardAbout({referringHost: 'l.instagram.com'})?.channel).toBe('instagram')
      expect(guessHeardAbout({referringHost: 'google.co.uk'})?.channel).toBe('search')
      expect(guessHeardAbout({referringHost: 'duckduckgo.com'})?.channel).toBe('search')
      // An AI assistant counts as a search.
      expect(guessHeardAbout({referringHost: 'chatgpt.com'})?.channel).toBe('search')
      expect(guessHeardAbout({referringHost: 'gemini.google.com'})?.channel).toBe('search')
    })

    it('does not take a mailbox for a search, nor guess from an unknown site', () => {
      expect(guessHeardAbout({referringHost: 'mail.google.com'})).toBeUndefined()
      expect(guessHeardAbout({referringHost: 'forum.effectivealtruism.org'})).toBeUndefined()
      expect(guessHeardAbout(undefined)).toBeUndefined()
    })

    it('trusts the tag we wrote over the site the click came through', () => {
      expect(
        guessHeardAbout({utmSource: 'reddit-vegan', referringHost: 'google.com'})?.channel,
      ).toBe('reddit')
      expect(guessHeardAbout({utmSource: 'fb'})?.channel).toBe('facebook')
      expect(guessHeardAbout({utmMedium: 'flyer', utmSource: 'a-vegan-cafe'})?.channel).toBe(
        'flyer',
      )
    })

    it('reads the group from utm_content when it names a listed one', () => {
      const group = {channel: 'facebook', placeId: 'facebook-vegan-date', guessed: true}
      expect(guessHeardAbout({utmSource: 'facebook', utmContent: 'vegan-date'})).toEqual(group)
      expect(guessHeardAbout({utmSource: 'facebook', utmContent: 'facebook-vegan-date'})).toEqual(
        group,
      )
      expect(guessHeardAbout({utmSource: 'reddit', utmContent: 'r-vegandating'})?.placeId).toBe(
        'reddit-vegandating',
      )
      // A group that is not listed: the channel alone. The tag itself is in `signup_sources`.
      expect(guessHeardAbout({utmSource: 'facebook', utmContent: 'some-other-group'})).toEqual({
        channel: 'facebook',
        guessed: true,
      })
    })

    it('recognises a listed website from its address', () => {
      expect(guessHeardAbout({referringHost: 'dateme.directory'})).toEqual({
        channel: 'website',
        placeId: 'dateme-directory',
        guessed: true,
      })
    })
  })
})
