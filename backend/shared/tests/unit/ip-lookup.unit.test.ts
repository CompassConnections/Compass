jest.mock('shared/monitoring/log')

import {clearIpLookupCache, greatCircleKm, lookupIp, toIpLookup} from 'shared/moderation/ip-lookup'

// The lookup of a signup address for the admin's "Private info" panel (proxycheck.io, v3).
describe('ip lookup', () => {
  // A home connection, as the provider answers it.
  const residential = {
    network: {
      asn: 'AS7922',
      provider: 'Comcast Cable Communications, LLC',
      organisation: 'Comcast Cable Communications, LLC',
      type: 'Residential',
    },
    location: {
      country_name: 'United States',
      region_name: 'California',
      city_name: 'Cupertino',
      latitude: 37.323,
      longitude: -122.0322,
    },
    detections: {
      proxy: false,
      vpn: false,
      compromised: false,
      scraper: false,
      tor: false,
      hosting: false,
      anonymous: false,
      risk: 0,
    },
    operator: null,
  }

  const answer = (body: unknown, status = 200) =>
    ({status, json: async () => body}) as unknown as Response

  const fetchMock = jest.fn()
  const realFetch = global.fetch
  const savedKey = process.env.PROXYCHECK_API_KEY

  beforeEach(() => {
    jest.resetAllMocks()
    clearIpLookupCache()
    global.fetch = fetchMock as unknown as typeof fetch
    delete process.env.PROXYCHECK_API_KEY
  })

  afterAll(() => {
    global.fetch = realFetch
    if (savedKey === undefined) delete process.env.PROXYCHECK_API_KEY
    else process.env.PROXYCHECK_API_KEY = savedKey
  })

  describe('toIpLookup', () => {
    it('reads the place, the network and a clean verdict', () => {
      expect(toIpLookup(residential)).toEqual({
        city: 'Cupertino',
        region: 'California',
        country: 'United States',
        latitude: 37.323,
        longitude: -122.0322,
        asn: 'AS7922',
        provider: 'Comcast Cable Communications, LLC',
        networkType: 'Residential',
        services: [],
        operator: null,
        risk: 0,
      })
    })

    it('lists what was detected, the most telling first, with the company behind it', () => {
      const lookup = toIpLookup({
        ...residential,
        detections: {
          ...residential.detections,
          hosting: true,
          vpn: true,
          anonymous: true,
          risk: 50,
        },
        operator: {name: 'IVPN', url: 'https://www.ivpn.net/'},
      })

      // `anonymous` is the provider's summary of the others, not a service of its own.
      expect(lookup.services).toEqual(['vpn', 'hosting'])
      expect(lookup.operator).toBe('IVPN')
      expect(lookup.risk).toBe(50)
    })

    it('gives nulls for whatever the provider leaves out', () => {
      expect(toIpLookup({network: {type: 'Business'}})).toEqual({
        city: null,
        region: null,
        country: null,
        latitude: null,
        longitude: null,
        asn: null,
        provider: null,
        networkType: 'Business',
        services: [],
        operator: null,
        risk: null,
      })
    })
  })

  describe('lookupIp', () => {
    it('asks nothing for a missing address or for text that is not one', async () => {
      expect(await lookupIp(undefined)).toBeNull()
      expect(await lookupIp('')).toBeNull()
      // What is stored came from a request header: it never reaches a URL unchecked.
      expect(await lookupIp('1.2.3.4/../../v2/5.6.7.8?key=x')).toBeNull()
      expect(fetchMock).not.toHaveBeenCalled()
    })

    it('asks for the one address, without a key when none is set', async () => {
      fetchMock.mockResolvedValue(answer({status: 'ok', '50.145.54.26': residential}))

      const lookup = await lookupIp(' 50.145.54.26 ')

      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(fetchMock.mock.calls[0][0]).toBe('https://proxycheck.io/v3/50.145.54.26')
      expect(lookup).toMatchObject({city: 'Cupertino', asn: 'AS7922', risk: 0})
    })

    it('sends the key when there is one', async () => {
      process.env.PROXYCHECK_API_KEY = 'abc-123'
      fetchMock.mockResolvedValue(answer({status: 'ok', '50.145.54.26': residential}))

      await lookupIp('50.145.54.26')

      expect(fetchMock.mock.calls[0][0]).toBe('https://proxycheck.io/v3/50.145.54.26?key=abc-123')
    })

    it('reads an answer keyed by another spelling of an IPv6 address', async () => {
      fetchMock.mockResolvedValue(
        answer({status: 'ok', '2606:4700:4700::1111': residential, query_time: 7}),
      )

      const lookup = await lookupIp('2606:4700:4700:0:0:0:0:1111')

      expect(lookup).toMatchObject({city: 'Cupertino'})
    })

    it('still answers on a warning, which the provider uses for a nearly spent allowance', async () => {
      fetchMock.mockResolvedValue(
        answer({
          status: 'warning',
          message: 'You are within 10% of your query limit for the day.',
          '50.145.54.26': residential,
        }),
      )

      expect(await lookupIp('50.145.54.26')).toMatchObject({city: 'Cupertino'})
    })

    it('asks once for an address looked up twice', async () => {
      fetchMock.mockResolvedValue(answer({status: 'ok', '50.145.54.26': residential}))

      await lookupIp('50.145.54.26')
      await lookupIp('50.145.54.26')

      expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    it('gives null, and asks again next time, when the allowance is spent', async () => {
      fetchMock.mockResolvedValueOnce(
        answer({status: 'denied', message: '100 queries exhausted'}, 429),
      )
      fetchMock.mockResolvedValueOnce(answer({status: 'ok', '50.145.54.26': residential}))

      expect(await lookupIp('50.145.54.26')).toBeNull()
      expect(await lookupIp('50.145.54.26')).toMatchObject({city: 'Cupertino'})
    })

    it('gives null rather than throwing when the provider cannot be reached', async () => {
      fetchMock.mockRejectedValue(new Error('The operation was aborted due to timeout'))

      expect(await lookupIp('50.145.54.26')).toBeNull()
    })
  })

  describe('greatCircleKm', () => {
    it('is zero for one place', () => {
      expect(greatCircleKm(48.8566, 2.3522, 48.8566, 2.3522)).toBe(0)
    })

    it('measures a neighbouring city and another continent', () => {
      // Cupertino to San Jose, then Paris to New York.
      expect(greatCircleKm(37.323, -122.0322, 37.3382, -121.8863)).toBeCloseTo(13, 0)
      expect(Math.round(greatCircleKm(48.8566, 2.3522, 40.7128, -74.006) / 10)).toBe(584)
    })
  })
})
