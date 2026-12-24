import * as Sentry from '@sentry/node'
import {Request, Response} from 'express'
import {type Bucket} from 'shared/rate-limit/limits'

import {type AuthedUser} from './endpoint'

/**
 * What `typedEndpoint` notes on the response while it handles a request, for an error report made
 * later in the chain: the endpoint's name in the schema, and the member once the token is verified.
 */
export type ApiRequestContext = {
  apiEndpoint?: string
  apiUserId?: string
  /**
   * What the rate limiter found when it verified the credentials (helpers/rate-limit.ts), so that
   * `typedEndpoint` does not verify them a second time: the caller, or why there is none.
   */
  apiAuth?: {user: AuthedUser | undefined; error: unknown}
  /**
   * What the limiter took from a paid quota for this request, until the provider has answered
   * (`keepQuota`): a request that fails before that gives it back (`giveBackUnspentQuota`).
   */
  quotaToGiveBack?: Bucket[]
}

/**
 * Sends an endpoint's unexpected error to Sentry, saying which endpoint and which member.
 *
 * The member and the endpoint are passed with this one event instead of being set on Sentry's scope:
 * a value set on the scope stays there for whichever request is handled next, unless Sentry isolates
 * requests, and that depends on instrumentation this server does not rely on.
 */
export function reportApiError(error: unknown, req: Request, res: Response) {
  const {apiEndpoint, apiUserId} = res.locals as ApiRequestContext
  Sentry.captureException(error, {
    ...(apiUserId ? {user: {id: apiUserId}} : {}),
    tags: {'api.endpoint': apiEndpoint, 'api.method': req.method},
    extra: {path: req.path},
  })
}
