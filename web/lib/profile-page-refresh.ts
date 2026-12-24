import {useEffect, useRef} from 'react'

/**
 * Lets an action taken on a profile page have the page read the member again, at once.
 *
 * The profile page holds the member it shows as it was when the page loaded (`fetchedProps` in
 * `pages/[username]/index.tsx`). A ban, its lifting or its confirmation changes that record, and
 * nothing told the page: `user/<id>` is broadcast to the member alone (docs/websocket-auth.md), so a
 * moderator's page kept the old state, and the ban bar said "Reload to see their profile as everyone
 * else does". The buttons that change the record now ask the page to read it again, the same way a
 * block asks for the reader's own record (`refreshPrivateUser`).
 *
 * A set, as there: the page that is open registers itself, and a button does not have to be handed
 * the page it sits on.
 */
const refreshers = new Set<() => Promise<unknown>>()

/** Has every open profile page read its member again. Resolves when they have. */
export const refreshOpenProfilePage = () =>
  Promise.all([...refreshers].map((refresh) => refresh().catch(() => undefined)))

/** For the profile page: `refresh` is called when an action on the page changed the member. */
export const useProfilePageRefresher = (refresh: () => Promise<unknown>) => {
  // The latest closure, without registering again on every render.
  const latest = useRef(refresh)
  latest.current = refresh
  useEffect(() => {
    const run = () => latest.current()
    refreshers.add(run)
    return () => {
      refreshers.delete(run)
    }
  }, [])
}
