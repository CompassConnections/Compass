import type {ErrorEvent} from '@sentry/nextjs'
import {APIError, getApiUrl, markApiCall} from 'common/api/utils'
import {
  apiCallTags,
  deviceStateTags,
  groupNetworkErrors,
  JUST_RESUMED_MS,
  networkErrorFingerprint,
  prepareErrorEvent,
  SENTRY_IGNORE_ERRORS,
  TRACE_PROPAGATION_TARGETS,
} from 'web/lib/sentry-config'

// The same test Sentry applies to `ignoreErrors`: a string is a substring match, a RegExp is tested.
const isIgnored = (message: string) =>
  SENTRY_IGNORE_ERRORS.some((pattern) =>
    typeof pattern === 'string' ? message.includes(pattern) : pattern.test(message),
  )

const errorEvent = (...values: string[]): ErrorEvent => ({
  type: undefined,
  exception: {values: values.map((value) => ({type: 'Error', value}))},
})

describe('SENTRY_IGNORE_ERRORS', () => {
  it.each([
    ['Websocket was closed.'],
    ['Error: Websocket was closed.'],
    ['Websocket message with txid 17 timed out.'],
    ['Websocket message timed out.'],
    ['WebsocketUnavailableError: Websocket message timed out.'],
    ['Error: Websocket message with txid 140 timed out.'],
    ['FirebaseError: Firebase: Error (auth/network-request-failed).'],
    ["ReferenceError: Can't find variable: EmptyRanges"],
    ['Error: Invalid call to runtime.sendMessage(). Tab not found.'],
    ["TypeError: undefined is not an object (evaluating 'window.__firefox__.reader')"],
    ["ReferenceError: Can't find variable: __firefox__"],
    [
      "TypeError: undefined is not an object (evaluating 'window.__firefox__.refresh_youtube_quality_CE645130236A4DFABF5791D542F0C869')",
    ],
    [
      "TypeError: undefined is not an object (evaluating 'window.ethereum.selectedAddress = undefined')",
    ],
    [
      'APIError: LinkedIn profiles cannot be read automatically. Please copy the text of the profile and paste it instead.',
    ],
  ])('drops %s', (message) => {
    expect(isIgnored(message)).toBe(true)
  })

  it.each([
    // Kept and grouped, not dropped: a spike of these is how an unreachable API shows.
    ['TypeError: Failed to fetch (api.compassmeet.com)'],
    ['TypeError: Load failed (api.compassmeet.com)'],
    ['TypeError: NetworkError when attempting to fetch resource. (api.compassmeet.com)'],
    // A sign-in that may really have failed.
    ['FirebaseError: Firebase: Error (auth/internal-error).'],
    ['Error: INTERNAL ASSERTION FAILED: Pending promise was never set'],
    // A request that failed for the member.
    ['APIError: Too Many Requests: rate limit exceeded.'],
    ['APIError: Firebase JWT expired.'],
    // An import that failed, as opposed to one refused on purpose.
    ['Error: Failed to extract profile'],
    ['Error: permission denied for table bookmarked_searches'],
    // Seen from in-app browsers, but Capacitor uses the same object in our iOS app.
    ["TypeError: undefined is not an object (evaluating 'window.webkit.messageHandlers')"],
    ["TypeError: Cannot read properties of undefined (reading 'id')"],
    ["ReferenceError: Can't find variable: profile"],
  ])('keeps %s', (message) => {
    expect(isIgnored(message)).toBe(false)
  })
})

describe('networkErrorFingerprint', () => {
  it.each([
    ['Failed to fetch (api.compassmeet.com)', 'api.compassmeet.com'],
    ['Load failed (api.compassmeet.com)', 'api.compassmeet.com'],
    [
      'NetworkError when attempting to fetch resource. (api.compassmeet.com)',
      'api.compassmeet.com',
    ],
    // Rethrown from the message of the original error, as the Supabase helper `run` does.
    ['TypeError: Load failed (abc.supabase.co)', 'abc.supabase.co'],
    ['TypeError: Failed to fetch (abc.supabase.co)', 'abc.supabase.co'],
    ['Failed to fetch (localhost:8088)', 'localhost:8088'],
  ])('groups %s under its host', (message, host) => {
    expect(networkErrorFingerprint(message)).toEqual(['network-error', host])
  })

  it('groups a failed fetch without a host on its own', () => {
    expect(networkErrorFingerprint('Failed to fetch')).toEqual(['network-error', 'unknown-host'])
    expect(networkErrorFingerprint('Load failed')).toEqual(['network-error', 'unknown-host'])
  })

  it.each([
    [undefined],
    [''],
    ['Websocket was closed.'],
    ['Too Many Requests: rate limit exceeded.'],
    ['Firebase: Error (auth/network-request-failed).'],
    // Not a fetch: the words appear inside another message.
    ['Image Load failed for /photo.jpg'],
    ['Failed to fetch dynamically imported module: https://compassmeet.com/chunk.js'],
    ['The photo upload said: Failed to fetch (api.compassmeet.com), try again'],
  ])('leaves %s to the default grouping', (message) => {
    expect(networkErrorFingerprint(message)).toBeUndefined()
  })
})

describe('groupNetworkErrors', () => {
  it('sets the fingerprint of a failed fetch', () => {
    const event = groupNetworkErrors(errorEvent('Load failed (api.compassmeet.com)'))
    expect(event.fingerprint).toEqual(['network-error', 'api.compassmeet.com'])
  })

  it('gives the three browser wordings the same fingerprint', () => {
    const fingerprints = [
      'Failed to fetch (api.compassmeet.com)',
      'Load failed (api.compassmeet.com)',
      'NetworkError when attempting to fetch resource. (api.compassmeet.com)',
    ].map((message) => groupNetworkErrors(errorEvent(message)).fingerprint)
    expect(fingerprints[1]).toEqual(fingerprints[0])
    expect(fingerprints[2]).toEqual(fingerprints[0])
  })

  it('looks at the error that was thrown, not at its causes', () => {
    const event = groupNetworkErrors(
      errorEvent('Failed to fetch (api.compassmeet.com)', 'Could not save the profile'),
    )
    expect(event.fingerprint).toBeUndefined()
  })

  it('returns other events untouched', () => {
    const event = errorEvent('permission denied for table bookmarked_searches')
    expect(groupNetworkErrors(event)).toBe(event)
    expect(event.fingerprint).toBeUndefined()
  })

  it('returns an event without an exception untouched', () => {
    const event: ErrorEvent = {type: undefined, message: 'hello'}
    expect(groupNetworkErrors(event)).toBe(event)
    expect(event.fingerprint).toBeUndefined()
  })
})

describe('apiCallTags', () => {
  it('tags an API error with its endpoint, method and status', () => {
    const error = markApiCall(new APIError(429, 'Too Many Requests: rate limit exceeded.'), {
      endpoint: 'get-profiles',
      method: 'GET',
    })
    expect(apiCallTags(error)).toEqual({
      'api.endpoint': 'get-profiles',
      'api.method': 'GET',
      'api.status': '429',
    })
  })

  it('tags a failed fetch with its endpoint and method, and no status', () => {
    const error = markApiCall(new TypeError('Failed to fetch (api.compassmeet.com)'), {
      endpoint: 'update-profile',
      method: 'POST',
    })
    expect(apiCallTags(error)).toEqual({'api.endpoint': 'update-profile', 'api.method': 'POST'})
  })

  it.each([[undefined], [null], ['a string'], [new Error('not from the API client')]])(
    'adds nothing for %p',
    (exception) => {
      expect(apiCallTags(exception)).toEqual({})
    },
  )
})

describe('deviceStateTags', () => {
  it('describes a page in use on a good connection', () => {
    expect(deviceStateTags({online: true, visibility: 'visible', connectionType: '4g'})).toEqual({
      'device.online': 'true',
      'page.visibility': 'visible',
      'connection.type': '4g',
    })
  })

  it('says when the device is offline', () => {
    expect(deviceStateTags({online: false})['device.online']).toBe('false')
  })

  it('marks an error right after the page came back to the foreground', () => {
    expect(deviceStateTags({msSinceResume: 3_000})['page.just_resumed']).toBe('true')
    expect(deviceStateTags({msSinceResume: JUST_RESUMED_MS})['page.just_resumed']).toBe('true')
    expect(deviceStateTags({msSinceResume: JUST_RESUMED_MS + 1})['page.just_resumed']).toBe('false')
  })

  it('leaves out what the browser does not say', () => {
    expect(deviceStateTags({})).toEqual({})
    expect(deviceStateTags({online: true})).not.toHaveProperty('page.just_resumed')
    expect(deviceStateTags({online: true})).not.toHaveProperty('connection.type')
  })
})

describe('prepareErrorEvent', () => {
  it('groups a failed fetch and tags it with the call it came from', () => {
    const error = markApiCall(new TypeError('Failed to fetch (api.compassmeet.com)'), {
      endpoint: 'get-profiles',
      method: 'GET',
    })
    const event = prepareErrorEvent(errorEvent('Failed to fetch (api.compassmeet.com)'), {
      originalException: error,
    })
    expect(event.fingerprint).toEqual(['network-error', 'api.compassmeet.com'])
    expect(event.tags).toMatchObject({'api.endpoint': 'get-profiles', 'api.method': 'GET'})
  })

  it('keeps the tags the event already had', () => {
    const event = errorEvent('boom')
    event.tags = {flow: 'social-signin'}
    expect(prepareErrorEvent(event, {}).tags).toMatchObject({flow: 'social-signin'})
  })

  it('returns the event when there is no hint', () => {
    const event = errorEvent('boom')
    expect(prepareErrorEvent(event)).toBe(event)
  })
})

describe('TRACE_PROPAGATION_TARGETS', () => {
  // Sentry tests each pattern against the full URL, and a same-origin request by its path as well.
  const matches = (target: string) => TRACE_PROPAGATION_TARGETS.some((p) => p.test(target))

  it('covers our own origin by path', () => {
    expect(matches('/api/proxy-data')).toBe(true)
  })

  it('covers the API', () => {
    expect(matches(getApiUrl('get-profiles'))).toBe(true)
  })

  it.each([
    ['https://abc.supabase.co/rest/v1/profiles'],
    ['https://identitytoolkit.googleapis.com/v1/accounts:lookup'],
    ['https://fonts.googleapis.com/css2'],
    [`https://evil.example/?next=${getApiUrl('get-profiles')}`],
    ['//evil.example/path'],
  ])('leaves %s without trace headers', (url) => {
    expect(matches(url)).toBe(false)
  })
})
