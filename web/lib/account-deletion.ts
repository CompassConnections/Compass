import {useSyncExternalStore} from 'react'

/**
 * Whether the member is deleting their account right now, from the moment they confirm until the
 * home page is drawn (`deleteAccount`).
 *
 * Deleting signs the member out, and a page that needs a member answers a sign-out by sending them
 * to `/signin` (`useRedirectIfSignedOut`). Someone who had just deleted their account saw the
 * sign-in form for a moment before the home page. While this is true the redirect is held, and the
 * settings page draws the loading mark in place of its content.
 */
let deleting = false
const listeners = new Set<() => void>()

export const isDeletingAccount = () => deleting

export function setDeletingAccount(value: boolean) {
  if (deleting === value) return
  deleting = value
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export const useDeletingAccount = () =>
  useSyncExternalStore(subscribe, isDeletingAccount, () => false)
