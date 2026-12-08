import * as Sentry from '@sentry/node'
import {Request, Response} from 'express'

/**
 * What `typedEndpoint` notes on the response while it handles a request, for an error report made
 * later in the chain: the endpoint's name in the schema, and the member once the token is verified.
 */
export type ApiRequestContext = {apiEndpoint?: string; apiUserId?: string}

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
