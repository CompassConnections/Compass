import type {ErrorEvent} from '@sentry/nextjs'
import {IS_LOCAL} from 'common/hosting/constants'

const IS_NATIVE = !!process.env.NEXT_PUBLIC_WEBVIEW

/**
 * Whether Sentry's session replay may run at all, before consent is even considered.
 *
 * Shared by `instrumentation-client.ts`, which decides at load, and `startConsentedTracking()`, which
 * decides when the banner is accepted mid-session. The two have to agree, or accepting the banner in
 * the native shell would start a recorder that the cold-start path deliberately never starts.
 */
export const SENTRY_REPLAY_ENABLED = !IS_LOCAL && !IS_NATIVE

/**
 * Errors the client never sends: expected conditions, and bugs in the browser itself. A string matches
 * as a substring of the error message, a RegExp as written.
 *
 * An entry belongs here only if it cannot hide a bug of ours. Errors where a spike matters (a failed
 * fetch to the API) are kept and grouped instead, see `groupNetworkErrors`. The policy and the reason
 * for each entry are in docs/sentry.md.
 */
export const SENTRY_IGNORE_ERRORS: (string | RegExp)[] = [
  // The API websocket rejects its pending messages when the connection drops, which is what happens
  // whenever a phone sleeps or changes network (common/src/api/websocket-client.ts).
  'Websocket was closed.',
  /Websocket message with txid \d+ timed out\./,
  // Firebase's name for a request that never reached the network.
  'auth/network-request-failed',
  // A bug in WebKit's own <video> controls script; the name exists nowhere in our code.
  "Can't find variable: EmptyRanges",
]

// A fetch that never got an answer, in the wording of Chrome, Safari and Firefox. Sentry's fetch
// instrumentation appends the host in parentheses, and an error rethrown from its message (as the
// Supabase helper `run` does) carries the original type in front.
const FETCH_FAILURE =
  /^(?:[A-Za-z]+: )*(?:Failed to fetch|Load failed|NetworkError when attempting to fetch resource\.)(?: \(([^)]+)\))?$/

/** The fingerprint for a failed fetch, one per host, or undefined when the message is something else. */
export function networkErrorFingerprint(message: string | undefined): string[] | undefined {
  const match = message?.match(FETCH_FAILURE)
  if (!match) return undefined
  return ['network-error', match[1] ?? 'unknown-host']
}

/**
 * `beforeSend`: puts every failed fetch to one host in a single Sentry issue.
 *
 * Left alone, Sentry splits them by the page they happened on and by browser wording, and each new
 * split is a "new issue" that sends an email. One issue per host can be archived until it escalates,
 * so that a member's bad connection stays quiet and an unreachable API does not.
 */
export function groupNetworkErrors<E extends ErrorEvent>(event: E): E {
  // The last value is the error that was thrown; the ones before it are its causes.
  const thrown = event.exception?.values?.at(-1)
  const fingerprint = networkErrorFingerprint(thrown?.value)
  if (fingerprint) event.fingerprint = fingerprint
  return event
}
