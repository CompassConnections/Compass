import {cleanSignupSource, readSignupSource, SignupSource} from 'common/signup-source'
import {safeLocalStorage} from 'web/lib/util/local'

/**
 * Where this visitor came from, held until they sign up (common/src/signup-source.ts).
 *
 * Two places:
 *
 * - **Memory**, for this page load. Read once, below, as the module loads: before hydration and
 *   before anything can `router.replace` the tags out of the address. It is what is sent when the
 *   device refuses storage (a private window, a locked-down webview).
 * - **`localStorage`**, for a visitor who comes back another day (`keepSignupSource`, called from
 *   `useSaveSignupSource` for a signed-out visitor). Written without asking, by Martin's decision of
 *   2026-12-09: it holds no identifier, goes to no third party, and reaches the server only if the
 *   visitor creates an account. The answer to the analytics prompt does not touch it, and `/privacy`
 *   lists it.
 *
 * The first source seen wins: a visitor who found Compass on a forum and returns from a search engine
 * a week later came from the forum.
 */
export const SIGNUP_SOURCE_KEY = 'signup-source'

let thisVisit: SignupSource | undefined
if (typeof window !== 'undefined') {
  thisVisit = readSignupSource({
    search: window.location.search,
    referrer: document.referrer,
    ownHost: window.location.hostname,
  })
}

function storedSignupSource() {
  const stored = safeLocalStorage?.getItem(SIGNUP_SOURCE_KEY)
  if (!stored) return undefined
  try {
    return cleanSignupSource(JSON.parse(stored))
  } catch {
    return undefined
  }
}

/** Keeps this visit's source on the device, unless an earlier visit already left one. */
export function keepSignupSource() {
  if (!thisVisit || storedSignupSource()) return
  safeLocalStorage?.setItem(SIGNUP_SOURCE_KEY, JSON.stringify(thisVisit))
}

/** What to send with the sign-up: the earliest source known, or undefined when there is none. */
export function getSignupSource(): SignupSource | undefined {
  return storedSignupSource() ?? thisVisit
}

/** Once the account exists, the source is on the server and has no reason to stay here. */
export function forgetSignupSource() {
  thisVisit = undefined
  safeLocalStorage?.removeItem(SIGNUP_SOURCE_KEY)
}
