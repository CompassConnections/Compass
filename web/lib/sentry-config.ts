import type {ErrorEvent, EventHint} from '@sentry/nextjs'
import {APIError, getApiCall} from 'common/api/utils'
import {BACKEND_DOMAIN} from 'common/envs/constants'
import {IS_LOCAL} from 'common/hosting/constants'
import {escapeRegExp} from 'lodash'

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
  // whenever a phone sleeps or changes network (common/src/api/websocket-client.ts). The subscription
  // hook now handles these itself; the entries stay for any other place that lets one through. The
  // timeout is matched with and without the transaction id its message used to carry.
  'Websocket was closed.',
  /Websocket message (with txid \d+ )?timed out\./,
  // Firebase's name for a request that never reached the network.
  'auth/network-request-failed',
  // A bug in WebKit's own <video> controls script; the name exists nowhere in our code.
  "Can't find variable: EmptyRanges",
  // Safari's wording for a browser extension whose script, injected in the page, fails to message its
  // own background. `runtime` is the extensions' API: a page has none, and neither our code nor the
  // bundle calls it.
  'Invalid call to runtime.sendMessage()',
  // The namespace of the scripts Brave on iPhone runs in every page (reader mode, video quality),
  // inherited from Firefox for iOS. When its set-up has not run in a page, each of them fails with
  // "undefined is not an object (evaluating 'window.__firefox__.reader')" or "Can't find variable:
  // __firefox__", in a frame that is the page's address and no file of ours. The name exists nowhere
  // in our code.
  '__firefox__',
  // Brave on iPhone resetting its own crypto wallet object in a page where it was not set up:
  // "undefined is not an object (evaluating 'window.ethereum.selectedAddress = undefined')", in a
  // frame that is the page's address. `window.ethereum` is what wallets add to a page; the name
  // exists nowhere in our code.
  'window.ethereum',
  // The import refusing a site it cannot read (LinkedIn and the like). The form shows the member this
  // sentence, so nothing failed. Ours, from `backend/api/src/llm-extract-profile.ts`: the one entry
  // that would stop matching if that sentence is reworded.
  'profiles cannot be read automatically',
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

/**
 * Where the browser sends the trace headers (`sentry-trace`, `baggage`) that let Sentry tie an error
 * on the client to the API's handling of the same request: our own origin, which is the default, and
 * the API, which is on another host and so has to be named. Anchored at the start, so that a URL
 * which merely carries the API's address in its query does not qualify. Nothing else is listed on
 * purpose: a third party's server need not accept headers it does not expect, and a refused preflight
 * would fail the request itself.
 */
export const TRACE_PROPAGATION_TARGETS: RegExp[] = [
  /^\/(?!\/)/,
  new RegExp(`^https?://${escapeRegExp(BACKEND_DOMAIN)}/`),
]

/**
 * Tags saying which API call an error came from. "Too Many Requests" alone does not say which of a
 * page's calls hit the limit; the API client marks what it throws (`markApiCall`) and this reads it.
 */
export function apiCallTags(exception: unknown): Record<string, string> {
  const call = getApiCall(exception)
  if (!call) return {}
  const tags: Record<string, string> = {'api.endpoint': call.endpoint, 'api.method': call.method}
  if (exception instanceof APIError) tags['api.status'] = String(exception.code)
  return tags
}

/** What the device was doing when an error happened, as far as the browser says. */
export type DeviceState = {
  online?: boolean
  visibility?: string
  connectionType?: string
  /** Since the page last came back to the foreground; undefined if it never left it. */
  msSinceResume?: number
}

/** An error this soon after the page comes back is most likely the wake-up itself. */
export const JUST_RESUMED_MS = 10_000

/**
 * Tags that tell a phone waking up or a lost connection from a real failure: a burst of errors right
 * after the app returns to the foreground, or while offline, reads very differently from the same
 * errors on a page that was in use.
 */
export function deviceStateTags(state: DeviceState): Record<string, string> {
  const tags: Record<string, string> = {}
  if (state.online !== undefined) tags['device.online'] = String(state.online)
  if (state.visibility) tags['page.visibility'] = state.visibility
  if (state.connectionType) tags['connection.type'] = state.connectionType
  if (state.msSinceResume !== undefined) {
    tags['page.just_resumed'] = String(state.msSinceResume <= JUST_RESUMED_MS)
  }
  return tags
}

let resumedAt: number | undefined

/** Remembers when the page last came back to the foreground. Called once, where Sentry starts. */
export function trackPageResume() {
  if (typeof document === 'undefined') return
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') resumedAt = Date.now()
  })
}

export function readDeviceState(): DeviceState {
  if (typeof navigator === 'undefined' || typeof document === 'undefined') return {}
  // Chromium only; Safari and Firefox do not say what kind of connection they are on.
  const connection = (navigator as {connection?: {effectiveType?: string}}).connection
  return {
    online: navigator.onLine,
    visibility: document.visibilityState,
    connectionType: connection?.effectiveType,
    msSinceResume: resumedAt === undefined ? undefined : Date.now() - resumedAt,
  }
}

/**
 * `beforeSend`: everything the client adds to an error on its way out. Groups failed fetches by host
 * and tags the event with the API call it came from and the state of the device. The member it
 * happened to is set where the session is known (web/components/auth-context.tsx).
 */
export function prepareErrorEvent<E extends ErrorEvent>(event: E, hint?: EventHint): E {
  groupNetworkErrors(event)
  event.tags = {
    ...event.tags,
    ...apiCallTags(hint?.originalException),
    ...deviceStateTags(readDeviceState()),
  }
  return event
}
