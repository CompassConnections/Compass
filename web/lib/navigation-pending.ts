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

/** The path of the page a press on Back is leaving, until its page change has ended (`useLeavingPage`). */
let leavingFrom: string | undefined
/** Whether the page change that press asked for has started. */
let leaveStarted = false
let leaveTimer: ReturnType<typeof setTimeout> | undefined
const leavingListeners = new Set<() => void>()
/** How long a press on Back waits for its page change to start before it is let go. */
const START_GRACE_MS = 1000

function set(next: PendingNavigation | undefined) {
  if (pending === next) return
  pending = next
  listeners.forEach((listener) => listener())
}

function setLeavingFrom(next: string | undefined) {
  clearTimeout(leaveTimer)
  if (leavingFrom === next) return
  leavingFrom = next
  leavingListeners.forEach((listener) => listener())
}

const onStart = (url: string, options?: {shallow?: boolean}) => {
  // A shallow change stays on the page (a filter in the address, a step of a form): nothing to wait for.
  if (options?.shallow) return
  set({url, ownFeedback: performance.now() < ownFeedbackUntil})
  ownFeedbackUntil = 0
  if (leavingFrom !== undefined) {
    leaveStarted = true
    clearTimeout(leaveTimer)
  }
}
// Done, or given up. A page change that replaces another one reports the first as an error before
// it starts, so clearing here never clears the one that is still on its way.
const onEnd = () => {
  set(undefined)
  if (leaveStarted) setLeavingFrom(undefined)
}

/** Next's events are listened to while anything reads the store, and the store is emptied after. */
let readers = 0
function listen() {
  if (readers++ === 0) {
    Router.events.on('routeChangeStart', onStart)
    Router.events.on('routeChangeComplete', onEnd)
    Router.events.on('routeChangeError', onEnd)
  }
  return () => {
    if (--readers > 0) return
    Router.events.off('routeChangeStart', onStart)
    Router.events.off('routeChangeComplete', onEnd)
    Router.events.off('routeChangeError', onEnd)
    pending = undefined
    clearTimeout(leaveTimer)
    leavingFrom = undefined
  }
}

function subscribe(listener: () => void) {
  const stop = listen()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    stop()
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

function subscribeLeaving(listener: () => void) {
  const stop = listen()
  leavingListeners.add(listener)
  return () => {
    leavingListeners.delete(listener)
    stop()
  }
}

const getLeavingFrom = () => leavingFrom
const getServerLeavingFrom = () => undefined

/** Called by a press on Back, just before it asks for the page. */
function leavePage(from: string) {
  // A page change already on its way (a second press on Back) is the one to wait for.
  leaveStarted = pending !== undefined
  setLeavingFrom(from)
  // Back was refused ("Leave without saving?"), went one step back inside the page (a sign-up
  // step), or there was nothing to go back to: no page change comes, and the press is let go.
  if (!leaveStarted) leaveTimer = setTimeout(() => setLeavingFrom(undefined), START_GRACE_MS)
}

/**
 * For the Back button, which asks for its page by a call (`router.back()`) and so has no address
 * to compare with the page change in progress: `leaving` is true from `leave()` until the page
 * change that follows has ended, whichever way it ends. The button keeps its pressed look for that
 * time, so the tap is answered at once (the line at the top waits 300ms).
 *
 * `address` is the one of the page the button is on (`router.asPath`). The press is kept here, by
 * the path of the page being left, and not in the button: that page can redraw its header while
 * it waits (its data arrives, a panel opens), and a button drawn anew would have forgotten the
 * press. And the page that arrives may have a Back button of its own (a profile, from a
 * conversation), drawn just before Next says the page change is over: it is on another path, so
 * it is not lit.
 */
export function useLeavingPage(address: string) {
  const path = pathOf(address)
  const from = useSyncExternalStore(subscribeLeaving, getLeavingFrom, getServerLeavingFrom)
  return {leaving: from === path, leave: () => leavePage(path)}
}

/** The path of an address, without its query and hash. */
export function pathOf(url: string) {
  return url.split(/[?#]/)[0]
}
