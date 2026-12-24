import {Router} from 'next/router'
import {useSyncExternalStore} from 'react'

/**
 * The page change in progress: from the tap that asks for a page until that page is on screen.
 *
 * Next shows nothing in between. It keeps the page being left as it is until the next one is fully
 * drawn, which on a phone took up to two seconds with no sign that the tap was taken (measured
 * 2026-12-23). This is what the bottom bar reads to keep the tapped item lit, and what the line at
 * the top of the screen reads to show (`RouteProgress`).
 *
 * A store outside React and not a state of the app's root: the two readers are small, and a change
 * here redraws them alone, at once, ahead of the page being drawn.
 */
export type PendingNavigation = {
  /** The address asked for, as Next gives it: path, query and hash. */
  url: string
  /** What was tapped shows that the page is on its way, so the line at the top stays out. */
  ownFeedback: boolean
}

let pending: PendingNavigation | undefined
/** Until when a page change that starts counts as having its own feedback (`performance.now()`). */
let ownFeedbackUntil = 0
const listeners = new Set<() => void>()

function set(next: PendingNavigation | undefined) {
  if (pending === next) return
  pending = next
  listeners.forEach((listener) => listener())
}

const onStart = (url: string, options?: {shallow?: boolean}) => {
  // A shallow change stays on the page (a filter in the address, a step of a form): nothing to wait for.
  if (options?.shallow) return
  set({url, ownFeedback: performance.now() < ownFeedbackUntil})
  ownFeedbackUntil = 0
}
// Done, or given up. A page change that replaces another one reports the first as an error before
// it starts, so clearing here never clears the one that is still on its way.
const onEnd = () => set(undefined)

function subscribe(listener: () => void) {
  if (listeners.size === 0) {
    Router.events.on('routeChangeStart', onStart)
    Router.events.on('routeChangeComplete', onEnd)
    Router.events.on('routeChangeError', onEnd)
  }
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      Router.events.off('routeChangeStart', onStart)
      Router.events.off('routeChangeComplete', onEnd)
      Router.events.off('routeChangeError', onEnd)
      pending = undefined
    }
  }
}

const getSnapshot = () => pending
const getServerSnapshot = () => undefined

/** The page change in progress, if any. */
export function usePendingNavigation() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}

/**
 * Called by what was tapped, when it shows by itself that a page is on its way (a profile card and
 * the line along its top edge): the page change that starts within the next second is its own, and
 * the line at the top of the screen is not added to it. One moving element at a time.
 */
export function showsOwnNavigationFeedback() {
  ownFeedbackUntil = performance.now() + 1000
}

/** The path of an address, without its query and hash. */
export function pathOf(url: string) {
  return url.split(/[?#]/)[0]
}
