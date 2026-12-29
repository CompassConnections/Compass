import {BACKEND_DOMAIN} from 'common/envs/constants'
import {IS_LOCAL} from 'common/hosting/constants'

/**
 * Standard HTTP error codes used throughout the API
 */
export type ErrorCode =
  | 400 // Bad Request - client input error
  | 401 // Unauthorized - authentication required
  | 403 // Forbidden - insufficient permissions
  | 404 // Not Found - resource doesn't exist
  | 409 // Conflict - resource conflict
  | 422 // Unprocessable Entity - validation failed
  | 429 // Too Many Requests - rate limiting
  | 500 // Internal Server Error - unexpected server error
  | 503 // Service Unavailable - temporarily unavailable

/**
 * Extended error details for better error reporting
 */
export interface ErrorDetails {
  /** Field name that caused the error (for validation errors) */
  field?: string
  /** Additional context about the error */
  context?: string
  /** Original error if available */
  originalError?: string
  /** Suggested resolution or next steps */
  resolution?: string
  /**
   * What tripped an automatic account hold, beside `context: AUTO_BAN_UNDER_REVIEW_CODE`: one of
   * HOLD_CAUSES in common/moderation/ban.ts.
   */
  holdCause?: string
  /**
   * Which fixed rule refused a first message, beside `context: FIRST_MESSAGE_REJECTED_CODE`, with
   * what it counted or found: a `FirstMessageIssue` of common/moderation/first-message.ts.
   */
  rule?: string
  counted?: number
  found?: string
  /**
   * What the model review refused a first message for, beside `context:
   * OPENER_REVIEW_REJECTED_CODE`: an `OpenerAbuseKind` of common/moderation/first-message.ts.
   */
  abuse?: string
  /**
   * Which paid quota refused the call, beside `context: QUOTA_OWN_CODE` or `QUOTA_CEILING_CODE`
   * (common/rate-limit.ts): 'transcribe', 'extract', ...
   */
  quota?: string
  /** With `quota`: how many seconds until there is room again. */
  retryAfterSeconds?: number
}

/**
 * Comprehensive API error class with standardized error responses
 */
export class APIError extends Error {
  /** HTTP status code */
  code: ErrorCode
  /** Additional error details */
  details?: ErrorDetails | ErrorDetails[]
  /** Timestamp when error occurred */
  timestamp: string
  /** Unique error identifier for tracking */
  errorId?: string

  constructor(
    code: ErrorCode,
    message: string,
    details?: ErrorDetails | ErrorDetails[],
    errorId?: string,
  ) {
    super(message)
    this.code = code
    this.name = 'APIError'
    this.details = details
    this.timestamp = new Date().toISOString()
    this.errorId = errorId
  }

  /**
   * Convert error to a standardized JSON response
   */
  toJSON(): APIErrorResponse {
    return {
      error: {
        code: this.code,
        message: this.message,
        details: this.details,
        timestamp: this.timestamp,
        errorId: this.errorId,
      },
    }
  }
}

/**
 * Standardized API error response format
 */
export interface APIErrorResponse {
  error: {
    /** HTTP status code */
    code: number
    /** Human-readable error message */
    message: string
    /** Additional error details */
    details?: ErrorDetails | ErrorDetails[]
    /** Timestamp when error occurred */
    timestamp: string
    /** Unique error identifier for tracking */
    errorId?: string
  }
}

/**
 * Common API error factory functions for consistent error messages
 */
export class APIErrors {
  static badRequest(message: string, details?: ErrorDetails): APIError {
    return new APIError(400, message, details)
  }

  static unauthorized(
    message: string = 'Authentication required',
    details?: ErrorDetails,
  ): APIError {
    return new APIError(401, message, details)
  }

  static forbidden(message: string = 'Insufficient permissions', details?: ErrorDetails): APIError {
    return new APIError(403, message, details)
  }

  static notFound(message: string = 'Resource not found', details?: ErrorDetails): APIError {
    return new APIError(404, message, details)
  }

  static conflict(message: string, details?: ErrorDetails): APIError {
    return new APIError(409, message, details)
  }

  static validationFailed(details?: ErrorDetails | ErrorDetails[]): APIError {
    return new APIError(422, 'Validation failed', details)
  }

  static rateLimitExceeded(
    message: string = 'Rate limit exceeded',
    details?: ErrorDetails,
  ): APIError {
    return new APIError(429, message, details)
  }

  static internalServerError(
    message: string = 'Internal server error',
    details?: ErrorDetails,
    errorId?: string,
  ): APIError {
    return new APIError(500, message, details, errorId)
  }

  static serviceUnavailable(
    message: string = 'Service temporarily unavailable',
    details?: ErrorDetails,
  ): APIError {
    return new APIError(503, message, details)
  }
}

const prefix = ''

export function pathWithPrefix(path: string) {
  return `${prefix}${path}`
}

export function getWebsocketUrl() {
  const protocol = IS_LOCAL ? 'ws' : 'wss'
  return `${protocol}://${BACKEND_DOMAIN}/ws`
}

export function getApiUrl(path: string) {
  const protocol = IS_LOCAL ? 'http' : 'https'
  return `${protocol}://${BACKEND_DOMAIN}${prefix}/${path}`
}

/** Which API call an error came from: the endpoint's name in the schema, and the HTTP method. */
export type ApiCallInfo = {endpoint: string; method: string}

/**
 * Notes on an error which API call produced it, and returns the same error.
 *
 * An error from the API client says what went wrong ("Too Many Requests", "Failed to fetch") but not
 * which of the calls a page makes it was. The client marks whatever it throws, and the error report
 * reads the mark back with `getApiCall`. The property is not enumerable, so it does not show up when
 * the error is logged, serialized or compared.
 */
export function markApiCall<E>(error: E, call: ApiCallInfo): E {
  if (typeof error === 'object' && error !== null) {
    try {
      Object.defineProperty(error, 'apiCall', {value: call, enumerable: false, configurable: true})
    } catch {
      // A frozen error keeps travelling without the mark.
    }
  }
  return error
}

export function getApiCall(error: unknown): ApiCallInfo | undefined {
  if (typeof error !== 'object' || error === null) return undefined
  const call = (error as {apiCall?: ApiCallInfo}).apiCall
  if (typeof call?.endpoint !== 'string' || typeof call?.method !== 'string') return undefined
  return call
}
