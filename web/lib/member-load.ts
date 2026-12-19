import {APIError} from 'common/api/utils'
import {debug} from 'common/logger'
import {type PrivateUser, type User} from 'common/user'
import {sleep} from 'common/util/time'
import {api} from 'web/lib/api'

/**
 * Reads the signed-in member's two records, and keeps asking until the API has answered.
 *
 * This is the read every signed-in page waits for: until it returns, `useUser()` is `undefined` and
 * the home page shows its loading mark. It used to be asked once. A request that failed (the API
 * starting up, a rate limit, a connection that dropped for a second) left the member on the loading
 * mark until they reloaded, and a failure of `me/private` alone was read as "no account": the
 * member was shown the visitor's page while signed in.
 *
 * Only one answer means there is no member behind the Firebase session (someone part-way through
 * signing up): a 404 for their public record. Both records are created in one transaction, so the
 * public one decides, and `{user: null, privateUser: null}` comes back. Anything else that is not
 * the two records (no response, a 5xx, a rate limit, a token the API refused) is asked again, after
 * a pause that grows to the last value of `RETRY_MS`.
 *
 * `isCurrent` says whether the caller still wants the answer: it stops the retries once the member
 * has signed out or Firebase has answered again. Returns `undefined` when stopped that way.
 */
const RETRY_MS = [1000, 2000, 4000, 8000]

const isNotFound = (error: unknown) => error instanceof APIError && error.code === 404

type Member = {user: User; privateUser: PrivateUser} | {user: null; privateUser: null}

export async function loadMember(
  userId: string,
  isCurrent: () => boolean,
): Promise<Member | undefined> {
  for (let attempt = 0; isCurrent(); attempt++) {
    try {
      const [user, privateUser] = await Promise.all([
        api('user/by-id/:id', {id: userId}).catch((error) => {
          if (isNotFound(error)) return null
          throw error
        }),
        // Refused for a session with no member, which the 404 above already says: only a failure
        // next to a record that exists is worth another attempt.
        api('me/private').catch((error) => ({error})),
      ])
      if (!isCurrent()) return undefined
      if (!user) return {user: null, privateUser: null}
      if ('error' in privateUser) throw privateUser.error
      return {user, privateUser}
    } catch (error) {
      debug('Could not load the member, asking again', {attempt, error})
      // A pause between two attempts at a request that failed, not a wait for data to settle.
      await sleep(RETRY_MS[Math.min(attempt, RETRY_MS.length - 1)])
    }
  }
  return undefined
}
