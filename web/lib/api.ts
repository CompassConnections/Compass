import * as Sentry from '@sentry/nextjs'
import {API, APIParams, APIPath} from 'common/api/schema'
import {APIErrors} from 'common/api/utils'
import {debug} from 'common/logger'
import {typedAPICall} from 'common/util/api'
import {sleep} from 'common/util/time'

import {auth} from './firebase/users'
import {forgetRecentReads, readRecent} from './recent-reads'

// Writes that change nothing a page reads back: they leave the reads kept by `apiRecent` alone.
const QUIET_WRITES: APIPath[] = ['set-last-online-time']

export async function api<P extends APIPath>(path: P, params: APIParams<P> = {}) {
  const {authed} = API[path]

  try {
    if (authed) {
      await auth.authStateReady()
      if (auth.currentUser === null) {
        // User is definitely not logged in
        console.error(`api('${path}') called while unauthenticated`)
        throw APIErrors.unauthorized('Not authenticated')
      }
    }
  } catch (e) {
    // Remove try / catch once all hooks/components are fixed
    console.error('Need to fix this before removing try / catch', e)
    Sentry.logger.error('Need to fix this before removing try / catch' + String(e))
    let i = 0
    while (!auth.currentUser) {
      i++
      await sleep(i * 500)
      if (i > 5) {
        console.error('User did not load after 5 iterations')
        throw APIErrors.unauthorized('Not authenticated')
      }
    }
  }

  // The member is changing something: what was read before may no longer be true, and neither may
  // a read that is under way while the change is made (web/lib/recent-reads.ts).
  const changes = API[path].method !== 'GET' && !QUIET_WRITES.includes(path)
  if (changes) forgetRecentReads()
  try {
    return await typedAPICall(path, params, auth.currentUser)
  } finally {
    if (changes) forgetRecentReads()
  }
}

/**
 * `api` for a read that a page makes when it is drawn: the answer of the same call made less than a
 * minute ago is given again, unless the member has changed something since (web/lib/recent-reads.ts).
 * Not for a read that must be current: after a change made here, a poll, or an explicit refresh.
 */
export function apiRecent<P extends APIPath>(path: P, params: APIParams<P> = {}) {
  return readRecent(recentReadKey(path, params), () => api(path, params))
}

/** Forgets what `apiRecent` kept for one route, whatever its arguments. */
export function forgetRecent(path: APIPath) {
  forgetRecentReads(`${auth.currentUser?.uid ?? ''} ${path} `)
}

// The account is part of the key: nothing read by one member is given to the next one.
const recentReadKey = <P extends APIPath>(path: P, params: APIParams<P>) =>
  `${auth.currentUser?.uid ?? ''} ${path} ${JSON.stringify(params)}`

function curriedAPI<P extends APIPath>(path: P) {
  return (params: APIParams<P>) => api(path, params)
}

export const updateProfile = curriedAPI('update-profile')
export const updateUser = curriedAPI('me/update')
export const report = curriedAPI('report')

export const updateBackendLocale = (newLocale: string) => {
  if (!auth.currentUser) return
  debug('Updating backend locale to', newLocale)
  api('update-user-locale', {locale: newLocale}).catch((error) => {
    console.error('Failed to update user locale:', error)
  })
}
