/**
 * Calls `onReturn` when the person has come back to this page and stayed: the window has the focus
 * again, or its tab is shown again, and `delayMs` later that is still so. It can be called more than
 * once. Returns the function that stops watching.
 *
 * Written for the provider popups of `/signin`. Firebase reports a closed popup 8 seconds after the
 * fact (`_Timeout.AUTH_EVENT`, to leave a sign-in that is still in flight the time to land), and it
 * reports nothing at all while the popup is only hidden behind the page. Being back on the page is
 * the earlier sign, and the only one in the second case. On a phone the popup is a tab of its own, so
 * coming back shows as `visibilitychange`, not as `focus`.
 *
 * The delay is for the sign-in that worked. Firefox closes the popup before the page has exchanged
 * the credential, so for a moment a success looks the same as someone backing out. Going back to the
 * popup within the delay calls the whole thing off.
 */
export function watchReturnToPage(onReturn: () => void, delayMs: number) {
  let timer: ReturnType<typeof setTimeout> | undefined

  const disarm = () => clearTimeout(timer)
  const arm = () => {
    disarm()
    if (document.visibilityState !== 'visible') return
    timer = setTimeout(onReturn, delayMs)
  }

  window.addEventListener('focus', arm)
  window.addEventListener('blur', disarm)
  document.addEventListener('visibilitychange', arm)
  return () => {
    disarm()
    window.removeEventListener('focus', arm)
    window.removeEventListener('blur', disarm)
    document.removeEventListener('visibilitychange', arm)
  }
}
