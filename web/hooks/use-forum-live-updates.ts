import {useEffect, useRef} from 'react'

import {useApiSubscription} from './use-api-subscription'
import {useEvent} from './use-event'

/** Signals that arrive within this window are answered with one refetch. */
const COALESCE_MS = 400

/**
 * Live updates of the forum (docs/forum.md §1). The server sends an empty "something changed" signal
 * on one topic, `forum`, which only a signed-in connection may hear; this refetches the view the
 * member is on through the authed endpoints, which decide what they may see. Several signals close
 * together give one refetch. Nothing is replayed after a disconnection, so a reconnection refetches
 * too.
 */
export function useForumLiveUpdates(refresh: () => unknown, enabled: boolean) {
  const run = useEvent(refresh)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const schedule = useEvent(() => {
    if (timer.current) return
    timer.current = setTimeout(() => {
      timer.current = undefined
      void run()
    }, COALESCE_MS)
  })

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    [],
  )

  useApiSubscription({
    enabled,
    topics: ['forum'],
    onBroadcast: () => schedule(),
    onReconnect: () => schedule(),
  })
}
