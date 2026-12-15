import {useEffect} from 'react'

/**
 * Hides the mobile bottom nav bar for as long as the calling component is mounted.
 *
 * For a page whose own bar is pinned to the bottom (the composer of a conversation): the nav bar
 * under it is a second bottom bar, a row of screen height for navigation nobody uses mid-message,
 * and with the keyboard up it wedged itself between the keyboard and the input. The page must give
 * its own way out, since the bar is the way to every other page: a conversation has Back in its
 * header, which goes to the inbox when there is no history to go back to.
 *
 * It was `useHideBottomNavOnKeyboard`, which hid the bar only while the keyboard was open
 * (`keyboard-open` on `<body>`, set in `_app.tsx`).
 *
 * The rules live in `globals.css` (`.hide-bottom-nav`) so showing/hiding costs no re-render.
 * Zeroing `--bnv` there also reclaims the bar's height for the page below it.
 */
export const useHideBottomNav = () => {
  useEffect(() => {
    document.body.classList.add('hide-bottom-nav')
    return () => document.body.classList.remove('hide-bottom-nav')
  }, [])
}
