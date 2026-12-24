import {APIError, type ErrorDetails} from 'common/api/utils'

// What the API and its clients share about the paid quotas. The limiter itself, its numbers and its
// store are in backend/shared/src/rate-limit; docs/rate-limiting.md describes all of it.

/**
 * The header the web server puts `WEB_SERVER_KEY` in when it calls the API while rendering a page.
 * The limiter then counts the call in the web server's own bucket and not by the address it left
 * from, which is Vercel's and shared by every page being rendered.
 */
export const WEB_SERVER_KEY_HEADER = 'x-compass-server-key'

/** `details.context` of the 429 a caller gets when their own quota for the day is used up. */
export const QUOTA_OWN_CODE = 'quota-own'
/** `details.context` of the 503 everyone gets once the whole site's ceiling for the day is reached. */
export const QUOTA_CEILING_CODE = 'quota-ceiling'
/** `details.context` of the 503 a paid call gets when its count cannot be read. */
export const QUOTA_UNAVAILABLE_CODE = 'quota-unavailable'

/**
 * What a refused paid call says, read from the error the API client throws, or undefined when the
 * error is something else. `hours` is how long until the caller's own quota has room again, rounded
 * up, for the sentence shown to them.
 */
export const quotaRefusal = (
  error: unknown,
):
  | {kind: 'own' | 'ceiling' | 'unavailable'; quota: string | undefined; hours: number}
  | undefined => {
  if (!(error instanceof APIError)) return undefined
  const details = ([] as (ErrorDetails | undefined)[]).concat(error.details)[0]
  const kind =
    details?.context === QUOTA_OWN_CODE
      ? 'own'
      : details?.context === QUOTA_CEILING_CODE
        ? 'ceiling'
        : details?.context === QUOTA_UNAVAILABLE_CODE
          ? 'unavailable'
          : undefined
  if (!kind) return undefined
  const seconds = details?.retryAfterSeconds ?? 0
  return {kind, quota: details?.quota, hours: Math.max(1, Math.ceil(seconds / 3600))}
}
