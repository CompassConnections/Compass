import {APIErrors} from 'common/api/utils'
import {geodbFetch} from 'common/geodb'
import {sleep} from 'common/util/time'
import {GEODB_MAX_WAIT_MS, geodbPaceBucket} from 'shared/rate-limit/limits'
import {paidQuotaMode, takeTokens} from 'shared/rate-limit/store'

/** `data` of the failure a lookup answers with when it did not get its turn in time. */
export const GEODB_BUSY = 'GeoDB is busy'

/**
 * Waits for this lookup's turn. GeoDB's free plan takes one request a second from the whole site,
 * so the turns are one bucket in the shared store (docs/rate-limiting.md): whichever instance asks,
 * the API sends no faster than the provider takes.
 *
 * A search that finds the bucket empty waits for the next token, a second or two, and not for
 * longer: the form shows a spinner meanwhile, and a queue of searches each waiting its turn would
 * hold their requests open. False when the turn did not come in `GEODB_MAX_WAIT_MS`.
 *
 * When the store cannot be asked the lookup goes ahead: the provider bills nothing, and `geodbFetch`
 * tries a refused lookup again a bounded number of times.
 */
const geodbTurn = async () => {
  const mode = paidQuotaMode()
  if (mode === 'off') return true
  const deadline = Date.now() + GEODB_MAX_WAIT_MS
  for (;;) {
    // Not remembered: the wait is under a second, and the next try must ask the store again.
    const taken = await takeTokens([geodbPaceBucket()], {remember: false})
    if (taken.status !== 'refused') return true
    const wait = Math.ceil(taken.retryAfterSeconds * 1000)
    // In `log` mode nothing is refused: the lookup goes once it has waited what it may.
    if (Date.now() + wait > deadline) return mode === 'log'
    // Pacing a provider's limit, not waiting for data to settle.
    await sleep(wait)
  }
}

/** `geodbFetch`, in its turn. A failure with `GEODB_BUSY` when the turn did not come. */
export const pacedGeodbFetch = async (
  endpoint: string,
): Promise<{status: 'success' | 'failure'; data: any}> => {
  if (!(await geodbTurn())) return {status: 'failure', data: GEODB_BUSY}
  return geodbFetch(endpoint)
}

/** For the two search routes: a member told to try again, where an empty list would say "no such city". */
export const throwIfGeodbBusy = (result: {status: string; data: any}) => {
  if (result.status === 'failure' && result.data === GEODB_BUSY) {
    throw APIErrors.rateLimitExceeded('Too many searches, try again in a minute.')
  }
}
