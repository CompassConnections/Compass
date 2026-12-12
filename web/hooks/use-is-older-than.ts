import {useEffect, useState} from 'react'

/**
 * Whether `time` (epoch ms) is at least `ms` in the past. It turns true by itself the moment that
 * holds, so what depends on it appears without waiting for something else to render the component.
 */
export function useIsOlderThan(time: number, ms: number) {
  const [older, setOlder] = useState(() => Date.now() - time >= ms)
  useEffect(() => {
    const wait = time + ms - Date.now()
    // Also when the wait is over already: `time` may have changed since the first render.
    const timer = setTimeout(() => setOlder(true), Math.max(wait, 0))
    // A `time` that moved forward (a message sent again) starts the wait over.
    if (wait > 0) setOlder(false)
    return () => clearTimeout(timer)
  }, [time, ms])
  return older
}
