import type {ErrorEvent} from '@sentry/nextjs'
import {
  groupNetworkErrors,
  networkErrorFingerprint,
  SENTRY_IGNORE_ERRORS,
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
    ['Error: Websocket message with txid 140 timed out.'],
    ['FirebaseError: Firebase: Error (auth/network-request-failed).'],
    ["ReferenceError: Can't find variable: EmptyRanges"],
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
    ['Error: permission denied for table bookmarked_searches'],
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
