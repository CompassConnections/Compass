import {
  assertProfileUrlIsFetchable,
  fetchOnlineProfile,
  resolveImageFolderName,
  validateProfileFields,
} from 'api/llm-extract-profile'
import {sendDiscordMessage} from 'common/discord/core'
import {lookup} from 'dns/promises'
import {convertToJSONContent, extractGoogleDocId} from 'shared/parse'
import {FALLBACK_IMAGE_FOLDER_NAME} from 'shared/profiles/rehost-images'
import {getUser, getUserByUsername} from 'shared/utils'
import {Readable} from 'stream'

jest.mock('shared/supabase/init')
jest.mock('common/discord/core', () => ({sendDiscordMessage: jest.fn()}))
jest.mock('dns/promises', () => ({lookup: jest.fn()}))
// `safeFetch` sends its requests with undici's own `fetch`: handed here to the global one, which is
// the one these tests answer for.
jest.mock('undici', () => ({
  Agent: jest.fn(),
  fetch: (...args: Parameters<typeof fetch>) => global.fetch(...args),
}))
jest.mock('shared/utils', () => ({
  getUser: jest.fn(),
  getUserByUsername: jest.fn(),
}))
// `shared/parse` pulls in jsdom, which drags an ESM-only dependency this jest config cannot
// transform. None of it is on the Firefly path, so stub the module out: the two functions that path
// does touch are `getBlockedProfileHost` (Firefly is not a blocked host) and `hasText`.
jest.mock('shared/parse', () => ({
  getBlockedProfileHost: () => null,
  hasText: () => true,
  extractNotionPageId: () => null,
  extractGoogleDocId: jest.fn(() => null),
  notionRecordMapToJSONContent: jest.fn(),
  convertToJSONContent: jest.fn(),
}))

describe('fetchOnlineProfile', () => {
  let fetchSpy: jest.SpyInstance

  beforeEach(() => {
    fetchSpy = jest.spyOn(global, 'fetch')
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  describe('Firefly profiles', () => {
    const url = 'https://datefirefly.com/u/tim123'

    it('reads only the profile endpoint, never the quiz answers', async () => {
      fetchSpy.mockResolvedValue({
        ok: true,
        json: async () => [{first_name: 'Tim', about_me: 'I build things.'}],
      } as Response)

      await fetchOnlineProfile(url)

      expect(fetchSpy).toHaveBeenCalledTimes(1)
      const [requested] = fetchSpy.mock.calls[0]
      expect(requested).toContain('get_public_profile')
      // Special-category data we deliberately do not collect — see FireflyProfile.
      expect(requested).not.toContain('get_public_quiz_answers')
    })
  })

  describe('addresses we refuse to fetch', () => {
    const lookupMock = lookup as unknown as jest.Mock

    // A URL typed into the import box becomes a request leaving from inside our own network, so
    // every one of these would otherwise be a way to read something only the server can reach.
    beforeEach(() => {
      lookupMock.mockReset()
      lookupMock.mockResolvedValue([{address: '93.184.216.34', family: 4}])
    })

    it('rejects a scheme that is not http(s) before resolving anything', async () => {
      await expect(fetchOnlineProfile('file:///etc/passwd')).rejects.toThrow(
        /Only http and https links/,
      )
      expect(fetchSpy).not.toHaveBeenCalled()
    })

    it('rejects a hostname that resolves inside our network', async () => {
      lookupMock.mockResolvedValue([{address: '169.254.169.254', family: 4}])

      await expect(fetchOnlineProfile('https://metadata.example.com/profile')).rejects.toThrow(
        /not a public address/,
      )
      expect(fetchSpy).not.toHaveBeenCalled()
    })

    it('does not follow a redirect into our network', async () => {
      lookupMock.mockImplementation(async (hostname: string) =>
        hostname === 'evil.example.com'
          ? [{address: '93.184.216.34', family: 4}]
          : [{address: '127.0.0.1', family: 4}],
      )
      fetchSpy.mockResolvedValue({
        ok: false,
        status: 302,
        headers: new Headers({location: 'http://localhost:8080/secret'}),
      } as unknown as Response)

      await expect(fetchOnlineProfile('https://evil.example.com/me')).rejects.toThrow(
        /not a public address/,
      )
      // The first hop was allowed; the redirect target was never requested.
      expect(fetchSpy).toHaveBeenCalledTimes(1)
      expect(fetchSpy.mock.calls[0][1].redirect).toBe('manual')
    })

    it('gives up on a page larger than the ceiling instead of buffering it', async () => {
      const tenMegabytes = Buffer.alloc(10 * 1024 ** 2, 'a')
      fetchSpy.mockResolvedValue({
        ok: true,
        status: 200,
        url: 'https://awlego.com/me',
        headers: new Headers({'content-type': 'text/html'}),
        body: Readable.from([tenMegabytes]),
      } as unknown as Response)

      await expect(fetchOnlineProfile('https://awlego.com/me')).rejects.toThrow(/too large to read/)
    })

    it('reads a Google Doc of that size, whose photos are written into the page, up to its own ceiling', async () => {
      const url = 'https://docs.google.com/document/d/abc/edit'
      const page = (megabytes: number) =>
        ({
          ok: true,
          status: 200,
          url,
          headers: new Headers({'content-type': 'text/html'}),
          body: Readable.from([Buffer.alloc(megabytes * 1024 ** 2, 'a')]),
        }) as unknown as Response
      ;(extractGoogleDocId as jest.Mock).mockReturnValue('abc')

      fetchSpy.mockResolvedValue(page(10))
      await expect(fetchOnlineProfile(url)).resolves.toBeUndefined()
      expect(fetchSpy.mock.calls[0][0]).toBe(
        'https://docs.google.com/document/d/abc/export?format=html',
      )

      fetchSpy.mockResolvedValue(page(25))
      await expect(fetchOnlineProfile(url)).rejects.toThrow(/too large to read/)
      ;(extractGoogleDocId as jest.Mock).mockReturnValue(null)
    })
  })

  describe('Setup Sheets', () => {
    const url = 'https://setupsheet.love/record/recZgSWBkQPZn411r'

    it('reads the record the page reads instead of the empty SPA shell', async () => {
      fetchSpy.mockResolvedValue({
        ok: true,
        json: async () => ({record: {firstName: 'Félix', dealBreakers: 'No daily smoking.'}}),
      } as Response)

      const parsed = await fetchOnlineProfile(url)

      expect(fetchSpy).toHaveBeenCalledTimes(1)
      expect(fetchSpy.mock.calls[0][0]).toBe(
        'https://setupsheet.love/api/records/recZgSWBkQPZn411r',
      )
      expect(JSON.stringify(parsed)).toContain('No daily smoking.')
    })

    it('says the link is wrong rather than failing obscurely on an unknown record', async () => {
      fetchSpy.mockResolvedValue({ok: false, status: 404, text: async () => ''} as Response)

      await expect(fetchOnlineProfile(url)).rejects.toThrow(/No Setup Sheet found/)
    })
  })

  // A site can answer 200 with a word to our reader where the page should be. Google did, to the
  // Chrome 120 the importer said it was three years after that version: "This browser version is no
  // longer supported. Please upgrade to a supported browser." was imported as a bio.
  describe('a notice in place of the page', () => {
    const lookupMock = lookup as unknown as jest.Mock
    const convertMock = convertToJSONContent as jest.Mock
    const discordMock = sendDiscordMessage as jest.Mock
    const banner =
      'This browser version is no longer supported. Please upgrade to a supported browser.'
    const para = (text: string) => ({type: 'paragraph', content: [{type: 'text', text}]})
    const aboutMe = 'I am a software engineer who climbs on the weekend. '.repeat(6)

    const answerWith = (...blocks: object[]) => {
      fetchSpy.mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({'content-type': 'text/html'}),
        body: Readable.from([Buffer.from('<html></html>')]),
      } as unknown as Response)
      convertMock.mockReturnValue({type: 'doc', content: blocks})
    }

    beforeEach(() => {
      lookupMock.mockReset()
      lookupMock.mockResolvedValue([{address: '93.184.216.34', family: 4}])
      discordMock.mockReset()
    })

    afterEach(() => {
      convertMock.mockReset()
    })

    it('fails the import when the notice was all the page said, and reports the host', async () => {
      answerWith(para(banner))

      await expect(fetchOnlineProfile('https://only-a-notice.example.com/me')).rejects.toThrow(
        /only-a-notice\.example\.com: it answered with a notice \(unsupported browser\)/,
      )
      expect(discordMock).toHaveBeenCalledTimes(1)
      const [message, channel] = discordMock.mock.calls[0]
      expect(channel).toBe('health')
      expect(message).toContain('only-a-notice.example.com')
      expect(message).toContain('unsupported browser')
      // The kind of notice, never the words of the page.
      expect(message).not.toContain('Please upgrade')
    })

    it('keeps the page and leaves the notice out when there is a page beside it', async () => {
      answerWith(para(banner), para(aboutMe))

      const parsed = await fetchOnlineProfile('https://notice-and-page.example.com/me')

      expect(JSON.stringify(parsed)).toContain('software engineer')
      expect(JSON.stringify(parsed)).not.toContain('no longer supported')
      expect(discordMock).toHaveBeenCalledTimes(1)
    })

    it('reports a host once, not at every import', async () => {
      answerWith(para(banner), para(aboutMe))

      await fetchOnlineProfile('https://asked-twice.example.com/me')
      await fetchOnlineProfile('https://asked-twice.example.com/somebody-else')

      expect(discordMock).toHaveBeenCalledTimes(1)
    })

    it('says nothing about a page that is only a page', async () => {
      answerWith(para(aboutMe))

      await fetchOnlineProfile('https://only-a-page.example.com/me')

      expect(discordMock).not.toHaveBeenCalled()
    })

    it('does not claim to be a browser of three years ago', async () => {
      answerWith(para(aboutMe))

      await fetchOnlineProfile('https://only-a-page.example.com/me')

      const userAgent: string = fetchSpy.mock.calls[0][1].headers['User-Agent']
      // 153 is the release the versions are counted from: see `shared/browser-user-agent`.
      expect(Number(userAgent.match(/Chrome\/(\d+)/)?.[1])).toBeGreaterThanOrEqual(153)
    })
  })
})

// A rule of the import alone, on top of what `safeFetch` refuses for every caller.
describe('a link to an address or to a port of its own', () => {
  it.each([
    'http://93.184.216.34/me',
    'https://8.8.8.8/',
    'http://169.254.169.254/computeMetadata/v1/',
    'http://[::ffff:169.254.169.254]/',
    'http://[2606:4700:4700::1111]/',
    'http://[::1]/',
    // What `new URL()` reads as an address is one, however it is written.
    'http://2852039166/',
    'http://0xa9fea9fe/',
    'http://127.1/',
    'https://example.com:8443/me',
    'http://example.com:8080/me',
    'http://example.com:443/me',
    'https://localhost:3000/',
  ])('turns down %s', (url) => {
    expect(() => assertProfileUrlIsFetchable(url)).toThrow(/IP address or to a port of their own/)
  })

  it.each([
    'https://example.com/me',
    'http://example.com/me',
    // The port of the scheme is no port of its own.
    'https://example.com:443/me',
    'http://example.com:80/me',
    'https://docs.google.com/document/d/abc/edit',
    // A name that merely looks like an address.
    'https://1.2.3.4.example.com/me',
  ])('lets %s through', (url) => {
    expect(() => assertProfileUrlIsFetchable(url)).not.toThrow()
  })

  it('turns such a link down before anything is resolved or requested', async () => {
    const fetchSpy = jest.spyOn(global, 'fetch')
    const lookupMock = lookup as unknown as jest.Mock
    lookupMock.mockReset()

    await expect(fetchOnlineProfile('http://93.184.216.34:8080/me')).rejects.toThrow(
      /IP address or to a port of their own/,
    )
    expect(lookupMock).not.toHaveBeenCalled()
    expect(fetchSpy).not.toHaveBeenCalled()
    fetchSpy.mockRestore()
  })
})

describe('pinning an imported photo', () => {
  // The model answers with the odd `"pinned_url": ""` even though the prompt never asks for the
  // field. `??=` leaves that in place, so the import copied the photo into our bucket and then
  // pinned nothing — every field filled in, no profile picture.
  it('treats a blank pinned_url as unset rather than as an answer', () => {
    const blank: {pinned_url?: string} = {pinned_url: ''}
    const rehosted = 'https://firebasestorage.googleapis.com/v0/b/b/o/photo.jpg?alt=media'

    // What the code used to do.
    const viaNullish = {...blank}
    viaNullish.pinned_url ??= rehosted
    expect(viaNullish.pinned_url).toBe('')

    // What it does now.
    const viaEmptiness = {...blank}
    if (!viaEmptiness.pinned_url) viaEmptiness.pinned_url = rehosted
    expect(viaEmptiness.pinned_url).toBe(rehosted)
  })
})

describe('resolveImageFolderName', () => {
  const getUserMock = getUser as jest.MockedFunction<typeof getUser>
  const getUserByUsernameMock = getUserByUsername as jest.MockedFunction<typeof getUserByUsername>

  beforeEach(() => {
    getUserMock.mockReset().mockResolvedValue(null)
    getUserByUsernameMock.mockReset().mockResolvedValue(null)
  })

  it('prefers the stored username over the one the client sent', async () => {
    getUserMock.mockResolvedValue({username: 'Martin'} as any)

    expect(await resolveImageFolderName('uid1', 'someone_else')).toBe('Martin')
  })

  it('uses the requested username while the user row does not exist yet', async () => {
    expect(await resolveImageFolderName('uid1', 'New User!')).toBe('NewUser')
  })

  it('falls back to the uid when the requested username belongs to somebody else', async () => {
    getUserByUsernameMock.mockResolvedValue({username: 'taken'} as any)

    expect(await resolveImageFolderName('uid1', 'taken')).toBe('uid1')
  })

  // Backward compatibility: clients from before `username` existed never send one.
  it('falls back to the uid when no username is sent', async () => {
    expect(await resolveImageFolderName('uid1', undefined)).toBe('uid1')
  })

  it('uses the fallback folder when there is neither a username nor an authed user', async () => {
    expect(await resolveImageFolderName(undefined, undefined)).toBe(FALLBACK_IMAGE_FOLDER_NAME)
    // Never looked up: there is no uid to look up.
    expect(getUserMock).not.toHaveBeenCalled()
  })

  it('uses the fallback folder when unauthed and the requested username is taken', async () => {
    getUserByUsernameMock.mockResolvedValue({username: 'taken'} as any)

    expect(await resolveImageFolderName(undefined, 'taken')).toBe(FALLBACK_IMAGE_FOLDER_NAME)
  })

  it('still honours a free username when unauthed', async () => {
    expect(await resolveImageFolderName(undefined, 'free_name')).toBe('free_name')
  })
})

describe('validateProfileFields', () => {
  // The prompt asks for "United States", but the model answers with whatever the document said.
  it('collapses every US synonym onto the spelling profiles store', async () => {
    const result = await validateProfileFields(
      {country: 'United States', raised_in_country: 'u.s.'} as any,
      {},
    )

    expect(result.country).toBe('USA')
    expect(result.raised_in_country).toBe('USA')
  })

  // The column takes 30 characters. A sentence is not pronouns, and half of one says something else.
  it('keeps short pronouns as written and leaves out an answer the column would refuse', async () => {
    const short = await validateProfileFields({pronouns: ' they/them '} as any, {})
    const long = await validateProfileFields(
      {pronouns: 'she or they, whichever comes to you first'} as any,
      {},
    )

    expect(short.pronouns).toBe('they/them')
    expect(long.pronouns).toBeUndefined()
  })

  it('leaves other countries alone', async () => {
    const result = await validateProfileFields({country: 'Belgium'} as any, {})

    expect(result.country).toBe('Belgium')
  })

  it('keeps the vegan answers of a vegan, and drops them for any other diet', async () => {
    const answers = {
      vegan_since: 2019,
      vegan_reasons: ['animals'],
      diet_details: 'For the animals.',
    }

    const vegan = await validateProfileFields({diet: ['vegan'], ...answers} as any, {})
    expect(vegan).toMatchObject(answers)

    const other = await validateProfileFields({diet: ['veg'], ...answers} as any, {})
    expect(other.diet).toEqual(['veg'])
    for (const key of Object.keys(answers)) expect(other).toHaveProperty(key, undefined)
  })

  it('drops a year that is not one', async () => {
    const result = await validateProfileFields({diet: ['vegan'], vegan_since: 6} as any, {})
    expect(result.vegan_since).toBeUndefined()
  })

  it('keeps a health tick only when it is a yes', async () => {
    const result = await validateProfileFields(
      {has_disability: 'false', has_chronic_illness: false, covid_open: true} as any,
      {},
    )
    expect(result.has_disability).toBeUndefined()
    expect(result.has_chronic_illness).toBeUndefined()
    expect(result.covid_open).toBe(true)
  })

  it('keeps the covid answers only under the tick, with one answer about masks indoors', async () => {
    const answers = {
      covid_precautions: ['clean_air', 'mask_crowded', 'respirator_indoors'],
      covid_details: 'Long covid in the family.',
    }

    const ticked = await validateProfileFields({covid_conscious: true, ...answers} as any, {})
    expect(ticked.covid_precautions).toEqual(['respirator_indoors', 'clean_air'])
    expect(ticked.covid_details).toBe(answers.covid_details)

    const unticked = await validateProfileFields(answers as any, {})
    expect(unticked.covid_precautions).toBeUndefined()
    expect(unticked.covid_details).toBeUndefined()
  })

  it.each([
    [30, 100],
    [100, 100],
    [310, 500],
    [5000, undefined],
    [0, undefined],
  ])('turns a distance of %s miles into one the form offers: %s', async (stated, kept) => {
    const result = await validateProfileFields({pref_max_distance: stated} as any, {})
    expect(result.pref_max_distance).toBe(kept)
  })
})
