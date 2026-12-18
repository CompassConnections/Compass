import {useEffect} from 'react'

/**
 * Tells the rest of the page that a floating action is in the bottom right corner: the submit button
 * of the profile form ("Create profile" at the end of sign-up, "Save" on /profile).
 *
 * The consent banner lives in the same corner. Without this the button was drawn over it and covered
 * "Allow", so the only answer left in view was "No thanks" and "Create profile" read as the banner's
 * own accept button. With it the banner sits just above the button, and the button does not move
 * when the banner is answered.
 *
 * `aboveNav` is for a page that has the mobile bottom nav under the button (/profile); sign-up has
 * no nav, so its button is at the corner proper.
 *
 * The rules live in `globals.css` (`.floating-action`), next to the variables the button takes its
 * own position from, so the two cannot drift apart and marking the page costs no re-render.
 */
export const useFloatingAction = (enabled: boolean, aboveNav: boolean) => {
  useEffect(() => {
    if (!enabled) return
    const className = aboveNav ? 'floating-action-above-nav' : 'floating-action'
    document.body.classList.add(className)
    return () => document.body.classList.remove(className)
  }, [enabled, aboveNav])
}
