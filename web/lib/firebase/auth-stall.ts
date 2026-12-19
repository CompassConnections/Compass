import {type User as FirebaseUser} from 'firebase/auth'

/**
 * Notices when Firebase knows who is signed in and does not say so.
 *
 * Firebase calls its listeners (`onIdTokenChanged`, `onAuthStateChanged`) only once its start-up has
 * finished, and the last step of the start-up comes after it has the answer: it refreshes the
 * token, looks the account up, sets `auth.currentUser`, and then writes the session back to
 * IndexedDB. If that write does not complete, the listeners are never called. The app then waits
 * for an answer Firebase already has: `useUser()` stays `undefined`, and the home page shows its
 * loading mark for good, with the token refresh and the account lookup as the last requests of the
 * page (seen on the website in Firefox and in the iOS app, 2026-12-19; an IndexedDB write that never
 * completes reproduces it exactly).
 *
 * So `auth.currentUser` is read directly as well. Once it has held a user for `AUTH_STALL_GRACE_MS`
 * with no listener called, `onStalledUser` is given that user, once. The caller stops the watch
 * when a listener answers, which on a normal load is a few milliseconds after `currentUser` is set,
 * well inside the grace.
 *
 * `onSilent` is for the case this cannot rescue: nothing from Firebase at all after
 * `AUTH_SILENT_MS`, no listener and no user, on a page that is being looked at. It is called once,
 * to report it; the watch goes on.
 */
export const AUTH_STALL_GRACE_MS = 1500
export const AUTH_SILENT_MS = 15_000
const POLL_MS = 500

export function watchAuthStall(
  auth: {currentUser: FirebaseUser | null},
  onStalledUser: (user: FirebaseUser) => void,
  onSilent?: (waitedMs: number) => void,
) {
  const startedAt = Date.now()
  let userSeenAt: number | undefined
  let saidSilent = false

  const timer = setInterval(() => {
    const now = Date.now()
    const user = auth.currentUser
    if (user) {
      userSeenAt ??= now
      if (now - userSeenAt >= AUTH_STALL_GRACE_MS) {
        clearInterval(timer)
        onStalledUser(user)
      }
      return
    }
    userSeenAt = undefined
    // A page in a background tab has its timers slowed and its requests deferred: a long wait
    // there says nothing.
    const visible = typeof document === 'undefined' || document.visibilityState === 'visible'
    if (!saidSilent && visible && now - startedAt >= AUTH_SILENT_MS) {
      saidSilent = true
      onSilent?.(now - startedAt)
    }
  }, POLL_MS)

  return () => clearInterval(timer)
}
