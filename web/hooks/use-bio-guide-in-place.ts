import {useRouter} from 'next/router'
import {useEffect, useRef, useState} from 'react'

/**
 * The bio guide shown on the page of a form, in place of the form, while the form stays mounted.
 *
 * For the native app. There the editor's "Read full tips" link cannot open a tab, and following it
 * to `/tips-bio` unmounted the page it was on: Back from the guide then showed a sign-up started
 * over at step 1, or a profile editor without the changes not saved yet (2026-12-05, Martin). The
 * web still opens the guide in a new tab, which leaves the form's tab as it was.
 *
 * The page renders the guide when `shown` and hides its form (`hidden`, not unmounted). `open` goes
 * to `OptionalProfileUserForm` as `onOpenBioGuide`. The guide is a history entry of its own on the
 * page's URL, so the guide's Back button and the phone's both close it, and closing it returns to
 * the place in the form it was opened from.
 *
 * `inPageEntry` on a history entry tells the phone's back button that the entry is the page's own:
 * it then goes back through history instead of to the previous route (`handleBack` in `_app.tsx`).
 * The steps of `/signup` carry it too.
 *
 * `allowLeave`: asked when Back or Forward leads off the page, with the entry gone to. False keeps
 * Next from following it (`useLeaveGuard`). It is asked here because `beforePopState` has one slot
 * per router, and this hook holds it.
 */
export function useBioGuideInPlace(opts: {allowLeave?: (target: {as?: string}) => boolean} = {}) {
  const router = useRouter()
  const allowLeave = useRef(opts.allowLeave)
  allowLeave.current = opts.allowLeave
  const [shown, setShown] = useState(false)
  const shownRef = useRef(false)
  // Where the form was scrolled to when the guide opened.
  const scrollBefore = useRef(0)

  const show = (guide: boolean) => {
    // Opening: the form is still on screen at this point.
    if (guide) scrollBefore.current = window.scrollY
    shownRef.current = guide
    setShown(guide)
    if (guide) scrollTo(0, 0)
  }

  useEffect(() => {
    const onPopState = (e: PopStateEvent) => {
      const guide = !!e.state?.bioGuide
      if (guide !== shownRef.current) show(guide)
    }
    window.addEventListener('popstate', onPopState)
    // Back out of the guide, or between entries the page pushed on its own URL, is shown by the
    // page. Left to Next, it is a route change to the same page: Next scrolls to the top after the
    // scroll has been put back here, and rewrites the entry's state without what the page stored
    // in it (a sign-up entry then showed step 1 on a second visit).
    router.beforePopState((state) => {
      if ('inPageEntry' in state || shownRef.current) return false
      return allowLeave.current?.(state) ?? true
    })
    return () => {
      window.removeEventListener('popstate', onPopState)
      router.beforePopState(() => true)
    }
  }, [])

  // Once the guide has closed and the form is laid out again: back to where it was opened from.
  const wasShown = useRef(false)
  useEffect(() => {
    if (!shown && wasShown.current) scrollTo(0, scrollBefore.current)
    wasShown.current = shown
  }, [shown])

  const open = () => {
    window.history.pushState({...window.history.state, bioGuide: true, inPageEntry: true}, '')
    show(true)
  }

  return {shown, open}
}
