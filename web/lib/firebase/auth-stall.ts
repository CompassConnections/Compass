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
 * `onSilent` is for the case this cannot rescue: nothing from Firebase at all, no listener and no
 * user, on a page that has been in view for `AUTH_SILENT_MS` in one stretch. It is called once, to
 * report it; the watch goes on. It is given that time in view, and the time since the watch began,
 * which is longer when the page spent part of it out of view.
 *
 * Only time in view counts, and it starts again each time the page comes back. It was counted from
 * the start of the watch, and only the moment of the report had to be in view: a page that Facebook's
 * in-app browser loaded and showed 30 seconds later reported a silence the moment it appeared, with
 * every request of those 30 seconds still held back (COMPASS-99, 2026-12-21).
 */
export const AUTH_STALL_GRACE_MS = 1500
export const AUTH_SILENT_MS = 15_000
const POLL_MS = 500
// A browser slows or stops the timers of a page it is not showing, without always saying the page
// is hidden by the time they run again. Two checks this far apart mean the page was not running in
// between, which is counted as time out of view.
const MAX_POLL_GAP_MS = 4 * POLL_MS

export function watchAuthStall(
  auth: {currentUser: FirebaseUser | null},
  onStalledUser: (user: FirebaseUser) => void,
  onSilent?: (inViewMs: number, sinceStartMs: number) => void,
) {
  const startedAt = Date.now()
  let userSeenAt: number | undefined
  let saidSilent = false
  let lastPollAt = startedAt
  let inViewMs = 0

  const timer = setInterval(() => {
    const now = Date.now()
    const sinceLastPoll = now - lastPollAt
    lastPollAt = now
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
    // there says nothing, and neither does the moment it comes back.
    const visible = typeof document === 'undefined' || document.visibilityState === 'visible'
    inViewMs = visible && sinceLastPoll <= MAX_POLL_GAP_MS ? inViewMs + sinceLastPoll : 0
    if (!saidSilent && inViewMs >= AUTH_SILENT_MS) {
      saidSilent = true
      onSilent?.(inViewMs, now - startedAt)
    }
  }, POLL_MS)

  return () => clearInterval(timer)
}
