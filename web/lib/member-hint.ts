import {safeLocalStorage} from 'web/lib/util/local'

/**
 * Whether a member was signed in on this device at its last visit, known before the first paint.
 *
 * Firebase keeps the session in IndexedDB, which can only be read asynchronously, and the app's
 * JavaScript has to load before it can ask. Until then `useUser()` is `undefined`, and a page built
 * on the server for a visitor (the home page) is on screen as that visitor's page: a member saw the
 * landing page for as long as their connection took, then their directory.
 *
 * So the answer is mirrored into localStorage, which a script in `<head>` reads before anything is
 * drawn (`MEMBER_HINT_SCRIPT`, in `_document.tsx`), and puts as a class on `<html>`. A page that
 * would draw the wrong thing for a member styles against that class (`in-[.maybe-member]:hidden`),
 * so the choice is made in CSS, in the served HTML, with no React involved.
 *
 * `AuthProvider` owns both halves: it writes the hint when a member's account has loaded, removes it
 * when Firebase says nobody is signed in, and takes the class off `<html>` once Firebase has
 * answered either way. It also puts the class back when someone signs in, until their account has
 * loaded (`markMemberPending`). The class therefore means "probably a member, and not known yet",
 * and a style written against it stops applying by itself.
 *
 * It is a hint and nothing more. A session that expired since the last visit shows the loading mark
 * for the moment Firebase takes to say so, then the visitor's page.
 */
export const MEMBER_HINT_KEY = 'maybe-member'
export const MEMBER_HINT_CLASS = 'maybe-member'

/**
 * Inlined in `<head>`, so it runs before the body is parsed. Not `next/script` with
 * `beforeInteractive`: in the pages router that is emitted with `defer`, which lets the browser
 * paint first. localStorage throws where the browser denies site storage, hence the guard.
 */
export const MEMBER_HINT_SCRIPT = `try{if(localStorage.getItem('${MEMBER_HINT_KEY}'))document.documentElement.classList.add('${MEMBER_HINT_CLASS}')}catch(e){}`

export function rememberMember() {
  safeLocalStorage?.setItem(MEMBER_HINT_KEY, '1')
}

export function forgetMember() {
  safeLocalStorage?.removeItem(MEMBER_HINT_KEY)
}

/** Whether the page is marked as probably a member's, and their account has not loaded yet. */
export function isMemberPending() {
  return (
    typeof document !== 'undefined' &&
    document.documentElement.classList.contains(MEMBER_HINT_CLASS)
  )
}

/** Firebase has answered: whatever the page draws from here on, it draws from `useUser()`. */
export function clearMemberPending() {
  if (typeof document !== 'undefined') document.documentElement.classList.remove(MEMBER_HINT_CLASS)
}

/**
 * Someone has just signed in, and their account is not loaded yet: the page is marked as at the
 * device's start, so what is drawn meanwhile is the loading mark and not the visitor's page.
 * `AuthProvider` takes the mark off when the account has loaded, as it does at the start.
 */
export function markMemberPending() {
  if (typeof document !== 'undefined') document.documentElement.classList.add(MEMBER_HINT_CLASS)
}
