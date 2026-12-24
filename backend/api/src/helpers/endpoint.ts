import * as Sentry from '@sentry/node'
import {
  API,
  APIPath,
  APIResponseOptionalContinue,
  APISchema,
  ValidatedAPIParams,
} from 'common/api/schema'
import {APIErrors} from 'common/api/utils'
import {debug} from 'common/logger'
import {bannedFromWritingError, type BanReason} from 'common/moderation/ban'
import {PrivateUser} from 'common/user'
import {NextFunction, Request, Response} from 'express'
import * as admin from 'firebase-admin'
import {getIp} from 'shared/analytics'
import {getPrivateUserByKey, log} from 'shared/utils'
import {z} from 'zod'

import {type ApiRequestContext} from './report-error'

export {APIErrors} from 'common/api/utils'

// export type Json = Record<string, unknown> | Json[]
// export type JsonHandler<T extends Json> = (
//   req: Request,
//   res: Response
// ) => Promise<T>
// export type AuthedHandler<T extends Json> = (
//   req: Request,
//   user: AuthedUser,
//   res: Response
// ) => Promise<T>
// export type MaybeAuthedHandler<T extends Json> = (
//   req: Request,
//   user: AuthedUser | undefined,
//   res: Response
// ) => Promise<T>

export type AuthedUser = {
  uid: string
  creds: JwtCredentials | (KeyCredentials & {privateUser: PrivateUser})
}
type JwtCredentials = {kind: 'jwt'; data: admin.auth.DecodedIdToken}
type KeyCredentials = {kind: 'key'; data: string}
type Credentials = JwtCredentials | KeyCredentials

// export async function verifyIdToken(payload: string): Promise<DecodedIdToken> {
// TODO: make local dev work without firebase admin SDK setup.
// if (IS_LOCAL) {
//   // Skip real verification locally (to avoid needing to set up admin service account).
//   return {
//     aud: "",
//     auth_time: 0,
//     email_verified: false,
//     exp: 0,
//     firebase: {identities: {}, sign_in_provider: ""},
//     iat: 0,
//     iss: "",
//     phone_number: "",
//     picture: "",
//     sub: "",
//     uid: 'dev-user',
//     user_id: 'dev-user',
//     email: 'dev-user@example.com'
//   };
// }
//   return await admin.auth().verifyIdToken(payload);
// }

/** For logging only. The token was rejected, so whatever the client sent need not be JSON at all. */
const parseJwtHeader = (token: string) => {
  try {
    return JSON.parse(Buffer.from(token.split('.')[0], 'base64').toString())
  } catch {
    return undefined
  }
}

export const parseCredentials = async (req: Request): Promise<Credentials> => {
  const auth = admin.auth()
  const authHeader = req.get('Authorization')
  if (!authHeader) {
    throw APIErrors.unauthorized('Missing Authorization header.')
  }
  const authParts = authHeader.split(' ')
  if (authParts.length !== 2) {
    throw APIErrors.unauthorized('Invalid Authorization header.')
  }

  const [scheme, payload] = authParts
  switch (scheme) {
    case 'Bearer':
      if (payload === 'undefined') {
        throw APIErrors.unauthorized('Firebase JWT payload undefined.')
      }
      try {
        return {kind: 'jwt', data: await auth.verifyIdToken(payload)}
      } catch (err) {
        const code = (err as {code?: string}).code
        // Tokens run out every hour, so this one is routine rather than suspicious.
        if (code === 'auth/id-token-expired') {
          throw APIErrors.unauthorized('Firebase JWT expired.')
        }
        const _header = parseJwtHeader(payload)
        // This is somewhat suspicious, so get it into the firebase console
        console.error('Error verifying Firebase JWT: ', err, scheme, {
          jwtHeader: _header,
        })
        Sentry.captureException(err, {
          extra: {jwtHeader: _header},
        })
        // Firebase turned the token down, as opposed to failing to check it.
        if (code?.startsWith('auth/') && code !== 'auth/internal-error') {
          throw APIErrors.unauthorized('Invalid Firebase JWT.')
        }
        throw APIErrors.internalServerError('Error validating token.')
      }
    case 'Key':
      return {kind: 'key', data: payload}
    default:
      throw APIErrors.unauthorized('Invalid auth scheme; must be "Key" or "Bearer".')
  }
}

export const lookupUser = async (creds: Credentials): Promise<AuthedUser> => {
  switch (creds.kind) {
    case 'jwt': {
      if (typeof creds.data.user_id !== 'string') {
        throw APIErrors.unauthorized('JWT must contain user ID.')
      }
      return {uid: creds.data.user_id, creds}
    }
    case 'key': {
      const key = creds.data
      const privateUser = await getPrivateUserByKey(key)
      if (!privateUser) {
        debug('No private user exists with the provided API key')
        throw APIErrors.unauthorized('No private user exists with the provided API key.')
      }
      return {uid: privateUser.id, creds: {privateUser, ...creds}}
    }
    default:
      throw APIErrors.unauthorized('Invalid credential type.')
  }
}

export const validate = <T extends z.ZodTypeAny>(schema: T, val: unknown) => {
  const result = schema.safeParse(val)
  if (!result.success) {
    const issues = result.error.issues.map((i) => {
      const field = i.path.join('.')
      return {
        field: field === '' ? undefined : field,
        context: i.message,
      }
    })
    if (issues.length > 0) {
      log.error(issues.map((i) => `${i.field}: ${i.context}`).join('\n'))
    }
    console.error('Validation failed', {issues})
    debug('Validation failed', {issues, schema, val})
    Sentry.captureException(APIErrors.validationFailed(issues), {
      extra: {issues},
    })
    throw APIErrors.validationFailed(issues)
  } else {
    return result.data as z.infer<T>
  }
}

// export const jsonEndpoint = <T extends Json>(fn: JsonHandler<T>) => {
//   return async (req: Request, res: Response, next: NextFunction) => {
//     try {
//       res.status(200).json(await fn(req, res))
//     } catch (e) {
//       next(e)
//     }
//   }
// }
//
// export const authEndpoint = <T extends Json>(fn: AuthedHandler<T>) => {
//   return async (req: Request, res: Response, next: NextFunction) => {
//     try {
//       const authedUser = await lookupUser(await parseCredentials(req))
//       res.status(200).json(await fn(req, authedUser, res))
//     } catch (e) {
//       next(e)
//     }
//   }
// }
//
// export const MaybeAuthedEndpoint = <T extends Json>(
//   fn: MaybeAuthedHandler<T>
// ) => {
//   return async (req: Request, res: Response, next: NextFunction) => {
//     let authUser: AuthedUser | undefined = undefined
//     try {
//       authUser = await lookupUser(await parseCredentials(req))
//     } catch {
//       // it's treated as an anon request
//     }
//
//     try {
//       res.status(200).json(await fn(req, authUser, res))
//     } catch (e) {
//       next(e)
//     }
//   }
// }

export type APIHandler<N extends APIPath> = (
  props: ValidatedAPIParams<N>,
  auth: APISchema<N> extends {authed: true} ? AuthedUser : AuthedUser | undefined,
  req: Request,
) => Promise<APIResponseOptionalContinue<N>>

// Simple in-memory fixed-window rate limiter keyed by auth uid (or IP if unauthenticated)
// Not suitable for multi-instance deployments without a shared store, but provides basic protection.
// Limits are configurable via env:
//   API_RATE_LIMIT_PER_MIN_AUTHED
//   API_RATE_LIMIT_PER_MIN_UNAUTHED
// Endpoints can be exempted by adding their name to RATE_LIMIT_EXEMPT (comma-separated)
const __rateLimitState: Map<string, {windowStart: number; count: number}> = new Map()
let __rateLimitWindow = 0

function getRateLimitConfig() {
  const authed = Number(process.env.API_RATE_LIMIT_PER_MIN_AUTHED ?? 120)
  const unAuthed = Number(process.env.API_RATE_LIMIT_PER_MIN_UNAUTHED ?? 120)
  return {authedLimit: authed, unAuthLimit: unAuthed}
}

function rateLimitKey(name: string, req: Request, auth?: AuthedUser) {
  if (auth) return `uid:${auth.uid}`
  // fallback to IP for unauthenticated requests. Not `req.ip`: there is no `trust proxy`, so behind
  // Cloud Run that is Google's front end, and every visitor would share a single bucket.
  return `ip:${getIp(req)}`
}

// Since the shared limiter (helpers/rate-limit.ts, docs/rate-limiting.md) this is what counts when
// that one is off (`RATE_LIMIT_MODE=off`), in `log` mode, or when its store does not answer.
export function checkRateLimit(name: string, req: Request, res: Response, auth?: AuthedUser) {
  const {authedLimit, unAuthLimit} = getRateLimitConfig()

  const key = rateLimitKey(name, req, auth)
  const limit = auth ? authedLimit : unAuthLimit
  const now = Date.now()
  const windowMs = 60_000
  const windowStart = Math.floor(now / windowMs) * windowMs

  // Entries from a past window are never read again, and one key per client IP would otherwise grow
  // for as long as the instance lives.
  if (windowStart !== __rateLimitWindow) {
    __rateLimitState.clear()
    __rateLimitWindow = windowStart
  }

  let state = __rateLimitState.get(key)
  if (!state || state.windowStart !== windowStart) {
    state = {windowStart, count: 0}
    __rateLimitState.set(key, state)
  }
  state.count += 1

  const remaining = Math.max(0, limit - state.count)
  const reset = Math.ceil((state.windowStart + windowMs - now) / 1000)

  // Set standard-ish rate limit headers
  res.setHeader('X-RateLimit-Limit', String(limit))
  res.setHeader('X-RateLimit-Remaining', String(Math.max(0, remaining)))
  res.setHeader('X-RateLimit-Reset', String(reset))

  // console.log(`Rate limit check for ${key} on ${name}: ${state.count}/${limit} (remaining: ${remaining}, resets in ${reset}s)`)

  if (state.count > limit) {
    res.setHeader('Retry-After', String(reset))
    throw APIErrors.rateLimitExceeded('Too Many Requests: rate limit exceeded.')
  }
}

export const typedEndpoint = <N extends APIPath>(name: N, handler: APIHandler<N>) => {
  const apiSchema = API[name] as APISchema<N> & {
    deprecation?: {deprecated: boolean; migrationPath?: string; sunsetDate?: string}
  }
  const {
    props: propSchema,
    authed: authRequired,
    rateLimited = false,
    method,
    deprecation,
  } = apiSchema

  return async (req: Request, res: Response, next: NextFunction) => {
    // For the error report, should this request end in one (helpers/report-error.ts).
    const context = res.locals as ApiRequestContext
    context.apiEndpoint = String(name)

    let authUser: AuthedUser | undefined = undefined
    // The rate limiter runs first (helpers/rate-limit.ts) and has verified the credentials already.
    const limited = context.apiAuth
    if (limited) {
      authUser = limited.user
      if (authUser) context.apiUserId = authUser.uid
      else if (authRequired) return next(limited.error)
    } else {
      try {
        authUser = await lookupUser(await parseCredentials(req))
        context.apiUserId = authUser.uid
      } catch (e) {
        if (authRequired) return next(e)
      }
    }

    // Apply rate limiting before invoking the handler
    // Only when this endpoint was mounted without the limiter in front of it: with it, the count is
    // already taken, in the shared store or here in memory.
    if (rateLimited && !limited) {
      try {
        checkRateLimit(String(name), req, res, authUser)
      } catch (e) {
        return next(e)
      }
    }

    if (deprecation?.deprecated) {
      log('Deprecated endpoint called:', name, req)
    }

    const props = {
      ...(method === 'GET' ? req.query : req.body),
      ...req.params,
    }

    try {
      const resultOptionalContinue = await handler(
        validate(propSchema, props),
        authUser as AuthedUser,
        req,
      )

      const hasContinue =
        resultOptionalContinue &&
        'continue' in resultOptionalContinue &&
        'result' in resultOptionalContinue
      const result = hasContinue ? resultOptionalContinue.result : resultOptionalContinue

      if (!res.headersSent) {
        // Add deprecation headers for deprecated endpoints
        if (deprecation?.deprecated) {
          res.setHeader('Deprecation', 'true')
          if (deprecation.sunsetDate) {
            res.setHeader('Sunset', deprecation.sunsetDate)
          }
          if (deprecation.migrationPath) {
            res.setHeader('Link', `<${deprecation.migrationPath}>; rel="migration"`)
          }
        }

        // Convert bigint to number, b/c JSON doesn't support bigint.
        const convertedResult = deepConvertBigIntToNumber(result)
        // console.debug('API result', convertedResult)
        res.status(200).json(convertedResult ?? {success: true})
      }

      if (hasContinue) {
        await resultOptionalContinue.continue()
      }
    } catch (error) {
      next(error)
    }
  }
}

const deepConvertBigIntToNumber = (obj: any): any => {
  if (typeof obj === 'bigint') {
    return Number(obj)
  } else if (obj && typeof obj === 'object') {
    for (const [key, value] of Object.entries(obj)) {
      obj[key] = deepConvertBigIntToNumber(value)
    }
  }
  return obj
}

/**
 * Blocks a banned member from writing, with copy that fits which kind of ban it is.
 *
 * Every write path calls this rather than testing `isBannedFromPosting` itself: the three that did
 * so all threw a bare "You are banned", and a member on a provisional hold met that message on
 * every attempt without ever being told it was provisional.
 */
export const assertCanWrite = (creator: {
  isBannedFromPosting?: boolean
  banReason?: BanReason | null
}) => {
  if (!creator.isBannedFromPosting) return
  const {message, details} = bannedFromWritingError(creator.banReason)
  throw APIErrors.forbidden(message, details)
}
