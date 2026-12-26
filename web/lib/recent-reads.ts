/**
 * Reads of the API that a page change would make again, kept for a minute.
 *
 * Every page asks for the member's own data when it is drawn (notifications, compatibility scores,
 * spaces, starred members, ...), and so asked again at each page change: opening a profile from the
 * grid and going back made about 37 calls, against a limit then of 60 at once and 120 a minute
 * (docs/rate-limiting.md). A member looking through profiles at a normal pace was refused.
 *
 * A read kept here is given again to whoever asks for the same thing within `RECENT_READ_MS`, and
 * two askers at the same moment share one request. Nothing kept outlives something the member
 * changes: any call that is not a `GET` forgets all of it (`api` in `web/lib/api.ts`), and so does
 * a change of account. What other members change shows up to a minute late on a page opened twice,
 * which the pages already accept between two visits.
 */
export const RECENT_READ_MS = 60_000

const reads = new Map<string, {at: number; result: Promise<unknown>}>()

/**
 * `read()`, or the answer of the same read asked less than `maxAgeMs` ago. `key` names what is
 * read, with everything the answer depends on (the route, its arguments, the account).
 */
export function readRecent<T>(
  key: string,
  read: () => Promise<T>,
  maxAgeMs = RECENT_READ_MS,
): Promise<T> {
  const kept = reads.get(key)
  if (kept && Date.now() - kept.at < maxAgeMs) return kept.result as Promise<T>

  const result = read()
  const entry = {at: Date.now(), result}
  reads.set(key, entry)
  // A read that failed is not an answer: the next asker tries again.
  result.catch(() => {
    if (reads.get(key) === entry) reads.delete(key)
  })
  return result
}

/** Forgets the reads whose key starts with `prefix`, or all of them. The next asker reads again. */
export function forgetRecentReads(prefix?: string) {
  if (prefix === undefined) return reads.clear()
  for (const key of reads.keys()) if (key.startsWith(prefix)) reads.delete(key)
}
