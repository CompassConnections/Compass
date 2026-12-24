import {lookup as lookupWithCallback} from 'dns'
import {lookup} from 'dns/promises'
import {
  BlockedUrlError,
  isPubliclyRoutable,
  lookupPublicAddress,
  safeFetch,
} from 'shared/safe-fetch'
import {fetch as pinnedFetch} from 'undici'

// The options every `new Agent()` was given. Read when an agent is made, which is at the first
// `safeFetch` and not when the mock is set up.
const mockAgentOptions: any[] = []

jest.mock('dns/promises', () => ({lookup: jest.fn()}))
jest.mock('dns', () => ({lookup: jest.fn()}))
jest.mock('undici', () => ({
  Agent: class {
    constructor(options: unknown) {
      mockAgentOptions.push(options)
    }
  },
  fetch: jest.fn(),
}))

// The lookup made before a hop, and the one a socket is opened with.
const checkLookup = lookup as unknown as jest.Mock
const connectLookup = lookupWithCallback as unknown as jest.Mock
const fetchMock = pinnedFetch as unknown as jest.Mock

const PUBLIC = [{address: '93.184.216.34', family: 4}]

const answer = (status: number, headers: Record<string, string> = {}) =>
  ({status, ok: status >= 200 && status < 300, headers: new Headers(headers), body: null}) as any

/** `dns.lookup`, answering each name with what `records` holds for it. */
const resolveWith = (records: Record<string, {address: string; family: number}[]>) =>
  connectLookup.mockImplementation((hostname: string, _options: unknown, callback: any) =>
    callback(null, records[hostname] ?? PUBLIC),
  )

/** What `lookupPublicAddress` hands the socket, or the error it refuses with. */
const lookUp = (hostname: string, options: {all?: boolean} = {all: true}) =>
  new Promise<{error: Error | null; address: unknown; family?: number}>((resolve) =>
    lookupPublicAddress(hostname, options, (error, address, family) =>
      resolve({error, address, family}),
    ),
  )

beforeEach(() => {
  checkLookup.mockReset()
  connectLookup.mockReset()
  fetchMock.mockReset()
  checkLookup.mockResolvedValue(PUBLIC)
  resolveWith({})
})

describe('isPubliclyRoutable', () => {
  // The host is what `new URL()` makes of it, which is what the check sees: an IPv4-mapped address
  // comes out in hexadecimal, and a number or an octal form comes out dotted.
  it.each([
    // IPv4-mapped, the kernel connects these to the IPv4 address
    'http://[::ffff:169.254.169.254]/',
    'http://[::ffff:a9fe:a9fe]/',
    'http://[::ffff:127.0.0.1]/',
    'http://[::ffff:10.0.0.1]/',
    'http://[0:0:0:0:0:ffff:7f00:1]/',
    // not even a public address written that way
    'http://[::ffff:8.8.8.8]/',
    // the other ways of carrying an IPv4 address
    'http://[::127.0.0.1]/',
    'http://[::ffff:0:a9fe:a9fe]/',
    'http://[64:ff9b::a9fe:a9fe]/',
    'http://[64:ff9b:1::a9fe:a9fe]/',
    'http://[2002:a9fe:a9fe::]/',
    // IPv6 that is not the public internet
    'http://[::1]/',
    'http://[0000:0000:0000:0000:0000:0000:0000:0001]/',
    'http://[::]/',
    'http://[fd00::1]/',
    'http://[fc00::1]/',
    'http://[fd20:ce::254]/',
    'http://[fe80::1]/',
    'http://[fec0::1]/',
    'http://[ff02::1]/',
    'http://[100::1]/',
    'http://[2001::1]/',
    'http://[2001:db8::1]/',
    'http://[3fff::1]/',
    'http://[4000::1]/',
    'http://[e000::1]/',
    // IPv4, however it is written
    'http://169.254.169.254/',
    'http://2852039166/',
    'http://0xa9fea9fe/',
    'http://0251.0376.0251.0376/',
    'http://0/',
    'http://127.1/',
    'http://127.0.0.1:5432/',
    'http://10.1.2.3/',
    'http://100.100.100.200/',
    'http://172.16.0.1/',
    'http://172.31.255.255/',
    'http://192.168.1.1/',
    'http://192.0.0.8/',
    'http://192.0.2.1/',
    'http://192.88.99.1/',
    'http://198.18.0.1/',
    'http://198.51.100.7/',
    'http://203.0.113.9/',
    'http://224.0.0.1/',
    'http://255.255.255.255/',
    'http://user:password@127.0.0.1/',
    // not http(s), or not a URL
    'ftp://example.com/',
    'file:///etc/passwd',
    'not a url',
  ])('refuses %s', async (url) => {
    expect(await isPubliclyRoutable(url)).toBe(false)
    // An address has nothing to resolve.
    expect(checkLookup).not.toHaveBeenCalled()
  })

  it.each([
    'http://8.8.8.8/',
    'http://8.8.8.8:22/',
    'https://93.184.216.34/',
    // The neighbours of each refused range.
    'http://100.63.255.255/',
    'http://100.128.0.1/',
    'http://169.253.255.255/',
    'http://172.15.255.255/',
    'http://172.32.0.1/',
    'http://192.0.1.1/',
    'http://192.167.255.255/',
    'http://198.17.255.255/',
    'http://198.20.0.1/',
    'http://223.255.255.255/',
    'https://[2606:4700:4700::1111]/',
    'https://[2001:4860:4860::8888]/',
    'https://[2a00:1450:4001:81b::200e]/',
    'https://[2001:200::1]/',
    'https://[2003::1]/',
  ])('accepts %s', async (url) => {
    expect(await isPubliclyRoutable(url)).toBe(true)
  })

  it.each([
    ['a link-local address', [{address: '169.254.169.254', family: 4}]],
    ['loopback', [{address: '127.0.0.1', family: 4}]],
    // The form an AAAA record holding an IPv4-mapped address comes back in.
    ['an IPv4-mapped address', [{address: '::ffff:169.254.169.254', family: 6}]],
    ['an IPv4-mapped address in hexadecimal', [{address: '::ffff:a9fe:a9fe', family: 6}]],
    ['a NAT64 address', [{address: '64:ff9b::a9fe:a9fe', family: 6}]],
    ['a link-local address with its zone', [{address: 'fe80::1%eth0', family: 6}]],
    [
      'a public address and a private one',
      [
        {address: '93.184.216.34', family: 4},
        {address: '10.0.0.5', family: 4},
      ],
    ],
    ['nothing', []],
    ['something that is not an address', [{address: 'localhost', family: 4}]],
  ])('refuses a name that resolves to %s', async (_what, addresses) => {
    checkLookup.mockResolvedValue(addresses)
    expect(await isPubliclyRoutable('https://profile.example.com/me')).toBe(false)
  })

  it('refuses a name that does not resolve', async () => {
    checkLookup.mockRejectedValue(new Error('ENOTFOUND'))
    expect(await isPubliclyRoutable('https://nowhere.example.com/')).toBe(false)
  })

  it('accepts a name whose addresses are all public', async () => {
    checkLookup.mockResolvedValue([
      {address: '93.184.216.34', family: 4},
      {address: '2606:2800:220:1:248:1893:25c8:1946', family: 6},
    ])
    expect(await isPubliclyRoutable('https://profile.example.com/me')).toBe(true)
    expect(checkLookup).toHaveBeenCalledWith('profile.example.com', {all: true})
  })
})

describe('lookupPublicAddress', () => {
  it('hands the socket every address of a public name', async () => {
    const addresses = [
      {address: '93.184.216.34', family: 4},
      {address: '2606:2800:220:1:248:1893:25c8:1946', family: 6},
    ]
    resolveWith({'profile.example.com': addresses})

    expect(await lookUp('profile.example.com')).toEqual({
      error: null,
      address: addresses,
      family: undefined,
    })
  })

  it('answers with one address when one was asked for', async () => {
    resolveWith({'profile.example.com': [{address: '2606:4700:4700::1111', family: 6}, ...PUBLIC]})

    expect(await lookUp('profile.example.com', {})).toEqual({
      error: null,
      address: '2606:4700:4700::1111',
      family: 6,
    })
  })

  it('asks for every address whatever the socket asked for, and keeps its other options', async () => {
    await lookUp('profile.example.com', {all: false, hints: 32} as any)

    expect(connectLookup.mock.calls[0].slice(0, 2)).toEqual([
      'profile.example.com',
      {all: true, hints: 32},
    ])
  })

  it.each([
    ['loopback', [{address: '127.0.0.1', family: 4}]],
    ['the metadata address', [{address: '169.254.169.254', family: 4}]],
    ['an IPv4-mapped address', [{address: '::ffff:169.254.169.254', family: 6}]],
    ['a unique local address', [{address: 'fd00::1', family: 6}]],
    ['a public address and a private one', [...PUBLIC, {address: '192.168.1.1', family: 4}]],
    ['nothing', []],
  ])('refuses a name that resolves to %s', async (_what, addresses) => {
    resolveWith({'rebind.example.com': addresses})

    const {error, address} = await lookUp('rebind.example.com')

    expect(error).toBeInstanceOf(BlockedUrlError)
    // Nothing the socket could connect to.
    expect(address).toEqual([])
  })

  it('passes on a name that does not resolve', async () => {
    const notFound = Object.assign(new Error('getaddrinfo ENOTFOUND'), {code: 'ENOTFOUND'})
    connectLookup.mockImplementation((_hostname: string, _options: unknown, callback: any) =>
      callback(notFound),
    )

    expect((await lookUp('nowhere.example.com')).error).toBe(notFound)
  })
})

describe('safeFetch', () => {
  /**
   * undici's `fetch`, as far as these tests need it: it opens its socket with the lookup its agent
   * was made with, fails as the real one does when that lookup refuses, and answers otherwise.
   */
  const fetchThroughTheAgent = (response: any) =>
    fetchMock.mockImplementation(async (url: string) => {
      const {lookup: socketLookup} = mockAgentOptions[0].connect
      await new Promise<void>((resolve, reject) =>
        socketLookup(new URL(url).hostname, {all: true}, (error: Error | null) =>
          error ? reject(Object.assign(new TypeError('fetch failed'), {cause: error})) : resolve(),
        ),
      )
      return response
    })

  it('sends the request through the agent whose sockets it checks, without following redirects', async () => {
    fetchMock.mockResolvedValue(answer(200))

    const response = await safeFetch('https://profile.example.com/me')

    expect(response.status).toBe(200)
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://profile.example.com/me')
    expect(init.redirect).toBe('manual')
    expect(init.signal).toBeInstanceOf(AbortSignal)
    // One agent for every fetch, opening its sockets with `lookupPublicAddress`.
    expect(mockAgentOptions).toEqual([{connect: {lookup: lookupPublicAddress}}])
    expect(init.dispatcher.constructor.name).toBe('Agent')
  })

  it.each([
    'http://[::ffff:169.254.169.254]/computeMetadata/v1/',
    'http://[::ffff:127.0.0.1]:8080/internal/livez',
    'http://169.254.169.254/',
    'http://[::1]/',
  ])('refuses %s without a request', async (url) => {
    await expect(safeFetch(url)).rejects.toThrow(BlockedUrlError)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('refuses a name with a public record and a private one', async () => {
    checkLookup.mockResolvedValue([...PUBLIC, {address: '10.0.0.5', family: 4}])

    await expect(safeFetch('https://mixed.example.com/')).rejects.toThrow(BlockedUrlError)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each([
    'http://[::ffff:169.254.169.254]/latest/',
    'http://[::ffff:a9fe:a9fe]/latest/',
    'http://127.0.0.1:8080/secret',
  ])('does not follow a redirect to %s', async (location) => {
    fetchMock.mockResolvedValue(answer(302, {location}))

    await expect(safeFetch('https://evil.example.com/me')).rejects.toThrow(
      new BlockedUrlError(new URL(location).href),
    )
    // The first hop was allowed; the redirect target was never requested.
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('refuses a name that resolves to a private address once the socket is opened', async () => {
    // DNS rebinding: public when it is checked, private a moment later when it is connected to.
    checkLookup.mockResolvedValue(PUBLIC)
    resolveWith({'rebind.example.com': [{address: '169.254.169.254', family: 4}]})
    fetchThroughTheAgent(answer(200))

    await expect(safeFetch('https://rebind.example.com/token')).rejects.toThrow(
      new BlockedUrlError('https://rebind.example.com/token'),
    )
    expect(checkLookup).toHaveBeenCalledTimes(1)
    expect(connectLookup).toHaveBeenCalledTimes(1)
  })

  it('refuses a redirect target that turns private once the socket is opened', async () => {
    resolveWith({'rebind.example.com': [{address: '127.0.0.1', family: 4}]})
    fetchMock.mockImplementationOnce(async () =>
      answer(302, {location: 'https://rebind.example.com/token'}),
    )
    fetchThroughTheAgent(answer(200))

    await expect(safeFetch('https://evil.example.com/me')).rejects.toThrow(
      new BlockedUrlError('https://rebind.example.com/token'),
    )
  })

  it('reads a name that is public both times', async () => {
    fetchThroughTheAgent(answer(200))

    expect((await safeFetch('https://profile.example.com/me')).status).toBe(200)
    expect(connectLookup).toHaveBeenCalledTimes(1)
  })

  it('lets through what the network raises', async () => {
    const failure = Object.assign(new TypeError('fetch failed'), {
      cause: Object.assign(new Error('connect ECONNREFUSED'), {code: 'ECONNREFUSED'}),
    })
    fetchMock.mockRejectedValue(failure)

    await expect(safeFetch('https://down.example.com/')).rejects.toBe(failure)
  })

  it('follows redirects by hand, each one checked, and resolves a relative one', async () => {
    fetchMock
      .mockResolvedValueOnce(answer(301, {location: 'https://www.example.com/me'}))
      .mockResolvedValueOnce(answer(302, {location: '/profile'}))
      .mockResolvedValueOnce(answer(200))

    const response = await safeFetch('http://example.com/me')

    expect(response.status).toBe(200)
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      'http://example.com/me',
      'https://www.example.com/me',
      'https://www.example.com/profile',
    ])
    expect(checkLookup.mock.calls.map(([hostname]) => hostname)).toEqual([
      'example.com',
      'www.example.com',
      'www.example.com',
    ])
  })

  it('gives up after too many redirects', async () => {
    fetchMock.mockImplementation(async () => answer(302, {location: 'https://example.com/again'}))

    await expect(safeFetch('https://example.com/', {maxRedirects: 2})).rejects.toThrow(
      /Too many redirects/,
    )
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('returns a redirect that names no location as the answer', async () => {
    fetchMock.mockResolvedValue(answer(304))

    expect((await safeFetch('https://example.com/')).status).toBe(304)
  })

  describe('headers', () => {
    const sentHeaders = () => fetchMock.mock.calls.map(([, init]) => init.headers)

    it('names itself as the global fetch did when the caller names nothing', async () => {
      fetchMock.mockResolvedValue(answer(200))

      await safeFetch('https://example.com/a.jpg', {headers: {Accept: 'image/png'}})

      expect(sentHeaders()).toEqual([{'User-Agent': 'node', Accept: 'image/png'}])
    })

    it("keeps the caller's browser string, however it is capitalised", async () => {
      fetchMock.mockResolvedValue(answer(200))

      await safeFetch('https://example.com/', {headers: {'user-agent': 'Mozilla/5.0'}})

      expect(sentHeaders()).toEqual([{'user-agent': 'Mozilla/5.0'}])
    })

    const headers = {
      'User-Agent': 'Mozilla/5.0',
      Accept: 'text/html',
      Authorization: 'Bearer secret',
      cookie: 'session=secret',
      'Proxy-Authorization': 'Basic secret',
    }

    it('keeps every header on a redirect within the origin', async () => {
      fetchMock
        .mockResolvedValueOnce(answer(302, {location: '/elsewhere'}))
        .mockResolvedValueOnce(answer(200))

      await safeFetch('https://example.com/', {headers})

      expect(sentHeaders()).toEqual([headers, headers])
    })

    it('takes the credentials off once a redirect leaves the origin, and keeps the rest', async () => {
      fetchMock
        .mockResolvedValueOnce(answer(302, {location: 'https://other.example.net/'}))
        // Back where it started: what was taken off stays off.
        .mockResolvedValueOnce(answer(302, {location: 'https://example.com/back'}))
        .mockResolvedValueOnce(answer(200))

      await safeFetch('https://example.com/', {headers})

      const withoutCredentials = {'User-Agent': 'Mozilla/5.0', Accept: 'text/html'}
      expect(sentHeaders()).toEqual([headers, withoutCredentials, withoutCredentials])
    })

    it('counts another scheme or port as another origin', async () => {
      fetchMock
        .mockResolvedValueOnce(answer(301, {location: 'https://example.com/'}))
        .mockResolvedValueOnce(answer(200))

      await safeFetch('http://example.com/', {headers: {Authorization: 'Bearer secret'}})

      expect(sentHeaders()).toEqual([
        {'User-Agent': 'node', Authorization: 'Bearer secret'},
        {'User-Agent': 'node'},
      ])
    })
  })
})
