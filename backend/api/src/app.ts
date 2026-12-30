import {timingSafeEqual} from 'node:crypto'
import path from 'node:path'
import {hrtime} from 'node:process'

import {applyToPosition} from 'api/apply-to-position'
import {checkOptionName} from 'api/check-option-name'
import {contact} from 'api/contact'
import {createVote} from 'api/create-vote'
import {createVoteComment} from 'api/create-vote-comment'
import {deleteCompatibilityPrompt} from 'api/delete-compatibility-prompt'
import {deleteMessage} from 'api/delete-message'
import {deleteOption} from 'api/delete-option'
import {deleteSubscription} from 'api/delete-subscription'
import {editMessage} from 'api/edit-message'
import {editVote} from 'api/edit-vote'
import {editVoteComment} from 'api/edit-vote-comment'
import {getChannelMemberships} from 'api/get-channel-memberships'
import {getLastSeenChannelTime, setChannelLastSeenTime} from 'api/get-channel-seen-time'
import {getChannelsCountEndpoint} from 'api/get-channels-count'
import {getCompatibilityQuestionDegeneracy} from 'api/get-compatibility-question-degeneracy'
import {getCompatibilityRanking} from 'api/get-compatibility-ranking'
import {getHiddenProfiles} from 'api/get-hidden-profiles'
import {getLastMessages} from 'api/get-last-messages'
import {getMessagesCountEndpoint} from 'api/get-messages-count'
import {getOptionsEndpoint} from 'api/get-options'
import {getOptionsAdmin} from 'api/get-options-admin'
import {getPinnedCompatibilityQuestions} from 'api/get-pinned-compatibility-questions'
import {getChannelMessagesEndpoint} from 'api/get-private-messages'
import {getUser} from 'api/get-user'
import {hideProfile} from 'api/hide-profile'
import {mergeOptionsEndpoint} from 'api/merge-options'
import {reactToMessage} from 'api/react-to-message'
import {recomputeAllCompatibilityScoresHandler} from 'api/recompute-all-compatibility-scores'
import {renameOption} from 'api/rename-option'
import {saveSubscription} from 'api/save-subscription'
import {saveSubscriptionMobile} from 'api/save-subscription-mobile'
import {searchOptionsEndpoint} from 'api/search-options'
import {sendAnswerReminders} from 'api/send-answer-reminders'
import {sendCityNumberEmails} from 'api/send-city-number-emails'
import {sendEmptyRoomEmails} from 'api/send-empty-room-emails'
import {sendSearchNotifications} from 'api/send-search-notifications'
import {setChannelTyping} from 'api/set-channel-typing'
import {setOptionAlias} from 'api/set-option-alias'
import {sweepUnfinishedSignups} from 'api/sweep-unfinished-signups'
import {unhideProfile} from 'api/unhide-profile'
import {updateCompatibilityQuestionPin} from 'api/update-compatibility-question-pin'
import {updateConnectionInterests} from 'api/update-connection-interests'
import {updateOptions} from 'api/update-options'
import {updateVoteStatus} from 'api/update-vote-status'
import {vote} from 'api/vote'
import {getVoteMute, setVoteMute} from 'api/vote-mute'
import {API, type APIPath} from 'common/api/schema'
import {APIError, APIErrors, pathWithPrefix} from 'common/api/utils'
import {sendDiscordMessage} from 'common/discord/core'
import {DEPLOYED_WEB_URL, IS_DEV} from 'common/envs/constants'
import {IS_LOCAL} from 'common/hosting/constants'
import {filterDefined} from 'common/util/array'
import compression from 'compression'
import cors from 'cors'
import * as crypto from 'crypto'
import express, {type ErrorRequestHandler, type RequestHandler} from 'express'
import {OpenAPIV3} from 'openapi-types'
import {withMonitoringContext} from 'shared/monitoring/context'
import {log} from 'shared/monitoring/log'
import {metrics} from 'shared/monitoring/metrics'
import {refreshProfileAges} from 'shared/profiles/refresh-ages'
import {createSupabaseDirectClient} from 'shared/supabase/init'
import swaggerUi from 'swagger-ui-express'
import {z, ZodFirstPartyTypeKind, ZodTypeAny} from 'zod'

import {git} from './../metadata.json'
import {version as pkgVersion} from './../package.json'
import {askHelp} from './ask-help'
import {banUser} from './ban-user'
import {blockUser, unblockUser} from './block-user'
import {cancelEvent} from './cancel-event'
import {cancelRsvp} from './cancel-rsvp'
import {checkProfileImport} from './check-profile-import'
import {getCompatibleProfilesHandler} from './compatible-profiles'
import {createBlogPost} from './create-blog-post'
import {createBookmarkedSearch} from './create-bookmarked-search'
import {createComment} from './create-comment'
import {createCompatibilityQuestion} from './create-compatibility-question'
import {createDonation} from './create-donation'
import {createEvent} from './create-event'
import {createExpense} from './create-expense'
import {createForumReply} from './create-forum-reply'
import {createForumThread} from './create-forum-thread'
import {createOutreachSearch} from './create-outreach-search'
import {createPlaceSuggestion} from './create-place-suggestion'
import {createPrivateUserMessage} from './create-private-user-message'
import {createPrivateUserMessageChannel} from './create-private-user-message-channel'
import {createSpotlight} from './create-spotlight'
import {createTestimonial} from './create-testimonial'
import {createUserAndProfile} from './create-user-and-profile'
import {decideSpaceVerification} from './decide-space-verification'
import {declineFirstMessage} from './decline-first-message'
import {deleteAccountAdmin} from './delete-account-admin'
import {deleteBookmarkedSearch} from './delete-bookmarked-search'
import {deleteCompatibilityAnswer} from './delete-compatibility-answer'
import {deleteDonation} from './delete-donation'
import {deleteExpense} from './delete-expense'
import {deleteForumReply} from './delete-forum-reply'
import {deleteForumThread} from './delete-forum-thread'
import {deleteMe} from './delete-me'
import {deleteUnfinishedSignup} from './delete-unfinished-signup'
import {editForumReply} from './edit-forum-reply'
import {editForumThread} from './edit-forum-thread'
import {getAppVersions} from './get-app-versions'
import {getAssistantQuestions} from './get-assistant-questions'
import {getBanStatus} from './get-ban-status'
import {getBlogPost} from './get-blog-post'
import {getBlogPosts} from './get-blog-posts'
import {getBlogPostsAdmin} from './get-blog-posts-admin'
import {getBookmarkedSearches} from './get-bookmarked-searches'
import {getCompatibilityQuestions} from './get-compatibililty-questions'
import {getConnectionInterestsEndpoint} from './get-connection-interests'
import {getContactMessages} from './get-contact-messages'
import {getCountries} from './get-countries'
import {getCurrentPrivateUser} from './get-current-private-user'
import {getDeletedAccounts} from './get-deleted-accounts'
import {getDonationsAdmin} from './get-donations-admin'
import {getDonorBadge} from './get-donor-badge'
import {getEvents} from './get-events'
import {getExpensesAdmin} from './get-expenses-admin'
import {getFinancials} from './get-financials'
import {getForumThread} from './get-forum-thread'
import {getForumThreads} from './get-forum-threads'
import {getMe} from './get-me'
import {getMemberValueRanking} from './get-member-value-ranking'
import {getMyJobApplications} from './get-my-job-applications'
import {getMyProposalIds} from './get-my-proposal-ids'
import {getMyReferralCount} from './get-my-referral-count'
import {getMyReferrals} from './get-my-referrals'
import {getMyStars} from './get-my-stars'
import {getMyVoteChoices} from './get-my-vote-choices'
import {getNotifications} from './get-notifications'
import {getOutreachQueue} from './get-outreach-queue'
import {getOutreachStats} from './get-outreach-stats'
import {getPhotoVerification} from './get-photo-verification'
import {getPlaceSuggestions} from './get-place-suggestions'
import {getPrivateUserAdmin} from './get-private-user-admin'
import {getProfileAccess} from './get-profile-access'
import {getProfileAnswers} from './get-profile-answers'
import {getProfileComments} from './get-profile-comments'
import {getProfileFeed} from './get-profile-feed'
import {getProfileGate} from './get-profile-gate'
import {getProfiles} from './get-profiles'
import {getReferralLeaderboardHandler} from './get-referral-leaderboard'
import {getReferralTreeHandler} from './get-referral-tree'
import {getReportConversation} from './get-report-conversation'
import {getReports} from './get-reports'
import {getSearchAlert} from './get-search-alert'
import {getSpaceMembersAdmin} from './get-space-members-admin'
import {getSpaceVerificationRequests} from './get-space-verification-requests'
import {getSpaces} from './get-spaces'
import {getSpotlights} from './get-spotlights'
import {getSpotlightsAdmin} from './get-spotlights-admin'
import {getSupabaseToken} from './get-supabase-token'
import {getTestimonials} from './get-testimonials'
import {getTestimonialsMod} from './get-testimonials-mod'
import {getProfileHandler, getUserAndProfileHandler} from './get-user-and-profile'
import {getUserDataExport} from './get-user-data-export'
import {getUserJourneys} from './get-user-journeys'
import {hasFreeLike} from './has-free-like'
import {health} from './health'
import {type APIHandler, typedEndpoint} from './helpers/endpoint'
import {livenessProbe} from './helpers/liveness'
import {giveBackUnspentQuota, rateLimit} from './helpers/rate-limit'
import {reportApiError} from './helpers/report-error'
import {purgeResolvedReportedConversations} from './helpers/reported-conversations'
import {hideComment} from './hide-comment'
import {joinSpace} from './join-space'
import {leavePrivateUserMessageChannel} from './leave-private-user-message-channel'
import {leaveSpace} from './leave-space'
import {likeProfile} from './like-profile'
import {llmExtractProfileEndpoint} from './llm-extract-profile'
import {markAllNotifsRead} from './mark-all-notifications-read'
import {moderateForumReply, moderateForumThread} from './moderate-forum'
import {photoVerificationWebhook} from './photo-verification-webhook'
import {
  claimPrebuiltProfile,
  deletePrebuiltProfileEndpoint,
  getPrebuiltProfileEndpoint,
} from './prebuilt-profiles'
import {proposeSpace} from './propose-space'
import {removePinnedPhoto} from './remove-pinned-photo'
import {reopenPrivateUserMessageChannel} from './reopen-private-user-message-channel'
import {replyFromNotification} from './reply-from-notification'
import {repoStats} from './repo-stats'
import {report} from './report'
import {reportForumPost} from './report-forum-post'
import {requestProfileAccess} from './request-profile-access'
import {requestReviewPrompt} from './request-review-prompt'
import {requestSharePrompt} from './request-share-prompt'
import {requestSpaceVerification} from './request-space-verification'
import {requirePhotoVerification} from './require-photo-verification'
import {resolveReport} from './resolve-report'
import {rsvpEvent} from './rsvp-event'
import {searchLocationEndpoint} from './search-location'
import {searchNearCity} from './search-near-city'
import {searchUsers} from './search-users'
import {setCompatibilityAnswer} from './set-compatibility-answer'
import {setForumMute} from './set-forum-mute'
import {setLastOnlineTime} from './set-last-online-time'
import {setProfileAccess} from './set-profile-access'
import {setSpaceMemberAdmin} from './set-space-member-admin'
import {shipProfiles} from './ship-profiles'
import {starProfile} from './star-profile'
import {startPhotoVerification} from './start-photo-verification'
import {stats} from './stats'
import {statsBadge} from './stats-badge'
import {syncEmail} from './sync-email'
import {transcribeAudio} from './transcribe-audio'
import {unsubscribe} from './unsubscribe'
import {updateBlogPost} from './update-blog-post'
import {updateBookmarkedSearch} from './update-bookmarked-search'
import {updateDonation} from './update-donation'
import {updateEvent} from './update-event'
import {updateMe} from './update-me'
import {updateNotifSettings} from './update-notif-setting'
import {updateOutreachContact} from './update-outreach-contact'
import {updatePrivateUserMessageChannel} from './update-private-user-message-channel'
import {updateProfileEndpoint} from './update-profile'
import {updateSpacePaths} from './update-space-paths'
import {updateSpaceSettings} from './update-space-settings'
import {updateSpotlight} from './update-spotlight'
import {updateTestimonialStatus} from './update-testimonial-status'
import {updateUserLocale} from './update-user-locale'
import {validateUsernameEndpoint} from './validate-username'

// const corsOptions: CorsOptions = {
//   origin: ['*'], // Only allow requests from this domain
//   methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
//   allowedHeaders: ['Content-Type', 'Authorization'],
//   credentials: true, // if you use cookies or auth headers
// };
// Deliberately unrestricted: `Access-Control-Allow-Origin: *`, no `Access-Control-Allow-Credentials`.
// The API has no ambient authority to protect — auth is an `Authorization` header the caller must attach
// explicitly (see helpers/endpoint.ts), there is no session cookie, and a cross-origin page cannot read a
// visitor's Firebase token out of compassmeet.com's storage. That, not CORS, is what rules out CSRF here;
// CORS is a browser policy that curl and the native shells ignore anyway. The API is also meant to be
// publicly callable (Swagger docs, signed-out reads) and the Capacitor shells request from origins
// (capacitor://localhost, ionic://localhost) that an allowlist keeps breaking on.
//
// If auth ever becomes cookie-based — or this gains `credentials: true` — the wildcard has to be replaced
// with an explicit origin allowlist in the same change. See the CORS section of SECURITY.md.
const allowCorsUnrestricted: RequestHandler = cors({})

function cacheController(policy?: string): RequestHandler {
  return (_req, res, next) => {
    if (policy) res.appendHeader('Cache-Control', policy)
    next()
  }
}

const requestMonitoring: RequestHandler = (req, _res, next) => {
  const traceContext = req.get('X-Cloud-Trace-Context')
  const traceId = traceContext ? traceContext.split('/')[0] : crypto.randomUUID()
  const context = {endpoint: req.path, traceId}
  withMonitoringContext(context, () => {
    const startTs = hrtime.bigint()
    log(`${req.method} ${req.url}`)
    metrics.inc('http/request_count', {endpoint: req.path})
    next()
    // There's a bug worth flagging in that middleware. The timing/cleanup code after next() won't work as you expect:
    // next() is synchronous — it just hands off to the next middleware. The response hasn't been sent by the time endTs is captured. To measure actual latency you'd want to hook into res.on('finish', ...)
    const endTs = hrtime.bigint()
    const latencyMs = Number(endTs - startTs) / 1e6
    metrics.push('http/request_latency', latencyMs, {endpoint: req.path})
  })
}

const apiErrorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  // A paid call that failed before its provider answered goes back to the day's quota
  // (helpers/rate-limit.ts). Before the answer: the prod API has no CPU once a response is sent.
  // It never rejects, and does nothing on a request that took no quota.
  void giveBackUnspentQuota(res).then(() => answerWithError(error, req, res))
}

const answerWithError = (error: unknown, req: express.Request, res: express.Response) => {
  if (error instanceof APIError && error.code !== 500) {
    log.info(error)
    if (!res.headersSent) {
      res.status(error.code).json(error.toJSON())
    }
  } else {
    log.error(error)
    // This handler answers the request itself and passes nothing on, so the error filter in serve.ts
    // never sees an endpoint's error: without this line a 500 reaches the log and nothing else.
    reportApiError(error, req, res)
    if (!res.headersSent) {
      // Generic on purpose, including for a thrown APIError 500: many handlers build those from
      // `error.message`, which can carry Postgres constraint and column names. The detail is in the log.
      res.status(500).json(APIErrors.internalServerError('Internal server error').toJSON())
    }
  }
}

export const app = express()
// Cloud Run's frontend does not compress responses for us, so without this every JSON body goes out
// raw. API payloads are repetitive (the same keys across every row of a list) and compress heavily.
app.use(compression())
app.use(requestMonitoring)

const schemaCache = new WeakMap<ZodTypeAny, any>()

export function zodToOpenApiSchema(zodObj: ZodTypeAny): any {
  if (schemaCache.has(zodObj)) {
    return schemaCache.get(zodObj)
  }

  const def: any = (zodObj as any)._def
  const typeName = def.typeName as ZodFirstPartyTypeKind

  // Placeholder so recursive references can point here
  const placeholder: any = {}
  schemaCache.set(zodObj, placeholder)

  let schema: any

  switch (typeName) {
    case 'ZodString':
      schema = {type: 'string'}
      break
    case 'ZodNumber':
      schema = {type: 'number'}
      break
    case 'ZodBoolean':
      schema = {type: 'boolean'}
      break
    case 'ZodEnum':
      schema = {type: 'string', enum: def.values}
      break
    case 'ZodArray':
      schema = {type: 'array', items: zodToOpenApiSchema(def.type)}
      break
    case 'ZodObject': {
      const shape = def.shape()
      const properties: Record<string, any> = {}
      const required: string[] = []

      for (const key in shape) {
        const child = shape[key]
        properties[key] = zodToOpenApiSchema(child)
        if (!child.isOptional()) required.push(key)
      }

      schema = {
        type: 'object',
        properties,
        ...(required.length ? {required} : {}),
      }
      break
    }
    case 'ZodRecord':
      schema = {
        type: 'object',
        additionalProperties: zodToOpenApiSchema(def.valueType),
      }
      break
    case 'ZodIntersection': {
      const left = zodToOpenApiSchema(def.left)
      const right = zodToOpenApiSchema(def.right)
      schema = {allOf: [left, right]}
      break
    }
    case 'ZodLazy':
      schema = {type: 'object', description: 'Lazy schema - details omitted'}
      break
    case 'ZodEffects':
      // A refinement or a transform changes nothing of what the caller sends: document what it
      // wraps. Rich text (`contentSchema`) is one since it takes out media hosted elsewhere, and
      // would otherwise fall through to "string".
      schema = zodToOpenApiSchema(def.schema)
      break
    case 'ZodUnion':
      schema = {
        oneOf: def.options.map((opt: ZodTypeAny) => zodToOpenApiSchema(opt)),
      }
      break
    default:
      schema = {type: 'string'} // fallback for unhandled
  }

  Object.assign(placeholder, schema)
  return schema
}

function inferTag(route: string) {
  let tag = 'General'
  if (route.includes('user') || route.includes('profile')) tag = 'Profiles'
  if (route.includes('auth') || route.includes('login') || route === 'me') tag = 'Authentication'
  if (route.includes('search') || route.includes('location')) tag = 'Search'
  if (route.includes('message') || route.includes('channel')) tag = 'Messaging'
  if (route.includes('compatibility') || route.includes('question')) tag = 'Compatibility'
  if (
    route.includes('like') ||
    route.includes('ship') ||
    route.includes('star') ||
    route.includes('block')
  )
    tag = 'Relations'
  if (route.includes('event') || route.includes('rsvp')) tag = 'Events'
  if (route.includes('notification') || route.includes('notif')) tag = 'Notifications'
  if (route.includes('comment')) tag = 'Comments'
  if (route.includes('report') || route.includes('ban')) tag = 'Moderation'
  if (route.includes('option') || route.includes('locale')) tag = 'Utilities'
  return tag
}

function generateSwaggerPaths(api: typeof API) {
  const paths: Record<string, any> = {}

  for (const [route, config] of Object.entries(api)) {
    const pathKey = '/' + route.replace(/_/g, '-') // optional: convert underscores to dashes
    const method = config.method.toLowerCase()
    const summary = (config as any).summary ?? route

    const tag = (config as any).tag ?? inferTag(route)

    const operation: any = {
      summary,
      description: (config as any).description ?? '',
      tags: [tag],
      responses: {
        200: {
          description: 'Success',
          content: {
            'application/json': {
              schema: {type: 'object'},
              example: (config as any).exampleResponse ?? {},
            },
          },
        },
        400: {
          description: 'Bad Request - Invalid input or malformed request',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  message: {type: 'string'},
                  details: {type: 'object'},
                },
              },
            },
          },
        },
        401: {
          description: 'Unauthorized - Authentication required',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  message: {type: 'string'},
                },
              },
            },
          },
        },
        403: {
          description: 'Forbidden - Insufficient permissions',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  message: {type: 'string'},
                },
              },
            },
          },
        },
        404: {
          description: 'Not Found - Resource does not exist',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  message: {type: 'string'},
                },
              },
            },
          },
        },
        500: {
          description: 'Internal Server Error - Something went wrong on our end',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  message: {type: 'string'},
                },
              },
            },
          },
        },
      },
    }

    // Include props in request body for POST/PUT
    if (config.props && ['post', 'put', 'patch'].includes(method)) {
      operation.requestBody = {
        required: true,
        content: {
          'application/json': {
            schema: zodToOpenApiSchema(config.props),
            example: (config as any).exampleRequest ?? {},
          },
        },
      }
    }

    // Include props as query parameters for GET/DELETE
    if (config.props && ['get', 'delete'].includes(method)) {
      const shape = (config.props as z.ZodObject<any>)._def.shape()
      operation.parameters = Object.entries(shape).map(([key, zodType]) => {
        const typeMap: Record<string, string> = {
          ZodString: 'string',
          ZodNumber: 'number',
          ZodBoolean: 'boolean',
          ZodArray: 'array',
        }
        const t = zodType as z.ZodTypeAny // assert type to ZodTypeAny
        const typeName = t._def.typeName
        return {
          name: key,
          in: 'query',
          description: (config as any).paramDescriptions?.[key] ?? '',
          required: !(t.isOptional ?? false),
          schema: {type: typeMap[typeName] ?? 'string'},
        }
      })
    }

    paths[pathKey] = {
      [method]: operation,
    }

    if (config.authed) {
      operation.security = [{BearerAuth: []}]
    }
  }

  return paths
}

const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? 'API_KEY'

const accessInfo = `
  To obtain a token:

  **In your browser console while logged in (CTRL+SHIFT+C, then select the Console tab):**
\`\`\`js
const db = await new Promise((res, rej) => {
  const req = indexedDB.open('firebaseLocalStorageDb')
  req.onsuccess = () => res(req.result)
  req.onerror = rej
})
const req = db.transaction('firebaseLocalStorage', 'readonly').objectStore('firebaseLocalStorage').getAll()
req.onsuccess = () => {
  const id_token = req.result[0].value.stsTokenManager.accessToken
  console.log('YOUR_FIREBASE_JWT_TOKEN is the string below:')
  console.log(id_token)
  copy(id_token)
}
\`\`\`

**For testing (REST):**
\`\`\`bash
curl 'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}' \\
  -H 'Content-Type: application/json' \\
  --data '{"email":"you@example.com","password":"yourpassword","returnSecureToken":true}'
# Use the returned idToken as your Bearer token
\`\`\`

Tokens expire after **1 hour**. Refresh by calling \`getIdToken(true)\`.

Pass the token in the Authorization header for all authenticated requests:
\`\`\`
Authorization: Bearer YOUR_FIREBASE_JWT_TOKEN
\`\`\`

In the API docs, authenticate through the green button at the bottom right of this section (BearerAuth token).
`

const securitySchemes: OpenAPIV3.ComponentsObject['securitySchemes'] = {
  BearerAuth: {
    type: 'http',
    scheme: 'bearer',
    bearerFormat: 'JWT',
    description: 'Firebase JWT token obtained through authentication',
  },
}

if (IS_LOCAL) {
  securitySchemes.ApiKeyAuth = {
    type: 'apiKey',
    in: 'header',
    name: 'x-api-key',
    description: 'API key for internal/non-user endpoints',
  }
}

const swaggerDocument: OpenAPIV3.Document = {
  openapi: '3.0.0',
  info: {
    title: 'Compass API' + (IS_DEV ? ' (dev)' : ''),
    description: `
Compass is a free, open-source platform to help people form deep, meaningful, and lasting connections, whether platonic, romantic, or collaborative. Our API provides programmatic access to core platform features including user profiles, messaging, compatibility scoring, and community features.

## Access Tiers

### Tier 1: Public Access (no authentication required)
Some endpoints are publicly accessible without authentication, such as events and server health. These are marked as **public** in the endpoint documentation.

### Tier 2: User Access (Firebase authentication required)
Most endpoints require a valid Firebase JWT token. This gives you access to your own user data, profile, messages, and all interactive features.
${IS_LOCAL ? accessInfo : ''}

**Don't have an account?** [Register on Compass](${DEPLOYED_WEB_URL}/register) to get started.

## Rate Limiting

API requests are subject to rate limiting to ensure fair usage and platform stability. Exceeding limits will result in a \`429 Too Many Requests\` response. Rate limits are applied per authenticated user. Unauthenticated requests are limited by IP.

## Versioning

This documentation reflects API version ${pkgVersion}. Endpoints marked as **deprecated** will include a \`Sunset\` header indicating when they will be removed, and a \`Link\` header pointing to the replacement endpoint. Breaking changes are avoided where possible.

## Error Handling

All API responses follow a consistent error format:
\`\`\`json
{
  "message": "Human-readable error description",
  "details": { /* Optional additional context */ }
}
\`\`\`

Common HTTP status codes:
- \`200\` Success
- \`400\` Bad Request: invalid or missing input
- \`401\` Unauthorized: missing or expired token
- \`403\` Forbidden: valid token but insufficient permissions
- \`404\` Not Found: resource does not exist
- \`429\` Too Many Requests: rate limit exceeded
- \`500\` Internal Server Error

## Open Source

Compass is open source. Contributions, bug reports, and feature requests are welcome on [GitHub](https://github.com/CompassConnections/Compass).

## Git Information

Commit: ${git.revision} (${git.commitDate})`,
    version: pkgVersion,
    contact: {
      name: 'Compass Team',
      email: 'hello@compassmeet.com',
      url: 'https://compassmeet.com',
    },
  },
  paths: generateSwaggerPaths(API),
  components: {securitySchemes},
  tags: filterDefined([
    {
      name: 'General',
      description: 'General endpoints and health checks',
    },
    {
      name: 'Authentication',
      description: 'User authentication and account management endpoints',
    },
    {
      name: 'Users',
      description: 'User accounts',
    },
    {
      name: 'Profiles',
      description: 'User profile creation, retrieval, updating, and deletion',
    },
    {
      name: 'Search',
      description: 'User discovery and search functionality',
    },
    {
      name: 'Messages',
      description: 'Direct messaging between users',
    },
    {
      name: 'Compatibility',
      description: 'Compatibility questions, answers, and scoring',
    },
    {
      name: 'Relations',
      description: 'User relationships (likes, ships, blocks, comments)',
    },
    {
      name: 'Notifications',
      description: 'User notifications and preferences',
    },
    {
      name: 'Events',
      description: 'Community events and RSVP management',
    },
    {
      name: 'Votes',
      description: 'Voting system for user content and polls',
    },
    {
      name: 'Testimonials',
      description:
        'The public testimonials wall, plus the moderation endpoints that decide what appears on it',
    },
    {
      name: 'Blog',
      description:
        'The Compass blog: the public index and post reads, plus the admin endpoints that write and publish them',
    },
    {
      name: 'Spaces',
      description:
        'Spaces: parts of Compass reserved for people who share one identity (Vegan, Impact). Joining, leaving, and the moderation tools',
    },
    {
      name: 'Spotlights',
      description:
        'Member spotlights on the home page: consent-gated, admin-curated snapshots of real profiles',
    },
    {
      name: 'Reviews',
      description:
        'Deciding when to show the native App Store / Play Store review card (docs/app-store-reviews.md) and the share-or-donate video',
    },
    {
      name: 'Moderation',
      description: 'Report system and user moderation',
    },
    {
      name: 'Admin',
      description: 'Administrative functions including user bans and moderation',
    },
    {
      name: 'Contact',
      description: 'Contact form and support requests',
    },
    {
      name: 'Utilities',
      description: 'Helper functions and utilities',
    },
    IS_LOCAL && {
      name: 'Local',
      description: 'Local development and testing endpoints',
    },
  ]),
} as OpenAPIV3.Document

// Triggers Missing parameter name at index 3: *; visit https://git.new/pathToRegexpError for info
// May not be necessary
// app.options('*', allowCorsUnrestricted)

const handlers: {[k in APIPath]: APIHandler<k>} = {
  'ban-user': banUser,
  'require-photo-verification': requirePhotoVerification,
  'get-photo-verification': getPhotoVerification,
  'start-photo-verification': startPhotoVerification,
  'photo-verification-webhook': photoVerificationWebhook,
  'get-ban-status': getBanStatus,
  'get-private-user-admin': getPrivateUserAdmin,
  'compatible-profiles': getCompatibleProfilesHandler,
  contact: contact,
  'apply-to-position': applyToPosition,
  'get-my-job-applications': getMyJobApplications,
  'create-bookmarked-search': createBookmarkedSearch,
  'create-comment': createComment,
  'create-compatibility-question': createCompatibilityQuestion,
  'create-private-user-message': createPrivateUserMessage,
  'reply-from-notification': replyFromNotification,
  'create-private-user-message-channel': createPrivateUserMessageChannel,
  'create-user-and-profile': createUserAndProfile,
  'create-vote': createVote,
  'create-vote-comment': createVoteComment,
  'update-bookmarked-search': updateBookmarkedSearch,
  'delete-bookmarked-search': deleteBookmarkedSearch,
  'get-bookmarked-searches': getBookmarkedSearches,
  'get-my-stars': getMyStars,
  'get-my-proposal-ids': getMyProposalIds,
  'get-my-vote-choices': getMyVoteChoices,
  'delete-compatibility-answer': deleteCompatibilityAnswer,
  'delete-account-admin': deleteAccountAdmin,
  'delete-message': deleteMessage,
  'edit-message': editMessage,
  'edit-vote': editVote,
  'edit-vote-comment': editVoteComment,
  'get-channel-memberships': getChannelMemberships,
  'get-channel-messages': getChannelMessagesEndpoint,
  'get-channel-seen-time': getLastSeenChannelTime,
  'get-last-messages': getLastMessages,
  'get-compatibility-questions': getCompatibilityQuestions,
  'get-messages-count': getMessagesCountEndpoint,
  'get-channels-count': getChannelsCountEndpoint,
  'get-notifications': getNotifications,
  'get-options': getOptionsEndpoint,
  'search-options': searchOptionsEndpoint,
  'check-option-name': checkOptionName,
  'delete-compatibility-prompt': deleteCompatibilityPrompt,
  'recompute-all-compatibility-scores': recomputeAllCompatibilityScoresHandler,
  'get-compatibility-ranking': getCompatibilityRanking,
  'get-compatibility-question-degeneracy': getCompatibilityQuestionDegeneracy,
  'get-options-admin': getOptionsAdmin,
  'merge-options': mergeOptionsEndpoint,
  'delete-option': deleteOption,
  'rename-option': renameOption,
  'set-option-alias': setOptionAlias,
  'get-outreach-queue': getOutreachQueue,
  'get-outreach-stats': getOutreachStats,
  'get-member-value-ranking': getMemberValueRanking,
  'get-my-referrals': getMyReferrals,
  'get-my-referral-count': getMyReferralCount,
  'get-referral-tree': getReferralTreeHandler,
  'get-referral-leaderboard': getReferralLeaderboardHandler,
  'update-outreach-contact': updateOutreachContact,
  'create-outreach-search': createOutreachSearch,
  'get-search-alert': getSearchAlert,
  'get-testimonials': getTestimonials,
  'get-testimonials-mod': getTestimonialsMod,
  'create-testimonial': createTestimonial,
  'create-place-suggestion': createPlaceSuggestion,
  'get-forum-threads': getForumThreads,
  'get-forum-thread': getForumThread,
  'create-forum-thread': createForumThread,
  'edit-forum-thread': editForumThread,
  'delete-forum-thread': deleteForumThread,
  'create-forum-reply': createForumReply,
  'edit-forum-reply': editForumReply,
  'delete-forum-reply': deleteForumReply,
  'set-forum-mute': setForumMute,
  'report-forum-post': reportForumPost,
  'moderate-forum-thread': moderateForumThread,
  'moderate-forum-reply': moderateForumReply,
  'update-testimonial-status': updateTestimonialStatus,
  'get-blog-posts': getBlogPosts,
  'get-blog-post': getBlogPost,
  'get-blog-posts-admin': getBlogPostsAdmin,
  'create-blog-post': createBlogPost,
  'update-blog-post': updateBlogPost,
  'request-review-prompt': requestReviewPrompt,
  'request-share-prompt': requestSharePrompt,
  'get-spotlights': getSpotlights,
  'get-spotlights-admin': getSpotlightsAdmin,
  'create-spotlight': createSpotlight,
  'update-spotlight': updateSpotlight,
  'get-donor-badge': getDonorBadge,
  'get-financials': getFinancials,
  'get-donations-admin': getDonationsAdmin,
  'create-donation': createDonation,
  'delete-donation': deleteDonation,
  'update-donation': updateDonation,
  'get-expenses-admin': getExpensesAdmin,
  'create-expense': createExpense,
  'delete-expense': deleteExpense,
  'get-profile-answers': getProfileAnswers,
  'get-profile-comments': getProfileComments,
  'get-profile-feed': getProfileFeed,
  'get-profile-gate': getProfileGate,
  'get-countries': getCountries,
  'get-profiles': getProfiles,
  'get-supabase-token': getSupabaseToken,
  'get-user-journeys': getUserJourneys,
  'get-contact-messages': getContactMessages,
  'ask-help': askHelp,
  'get-assistant-questions': getAssistantQuestions,
  'get-place-suggestions': getPlaceSuggestions,
  'get-deleted-accounts': getDeletedAccounts,
  'get-reports': getReports,
  'get-report-conversation': getReportConversation,
  'resolve-report': resolveReport,
  'has-free-like': hasFreeLike,
  'hide-comment': hideComment,
  'hide-profile': hideProfile,
  'unhide-profile': unhideProfile,
  'get-hidden-profiles': getHiddenProfiles,
  'leave-private-user-message-channel': leavePrivateUserMessageChannel,
  'reopen-private-user-message-channel': reopenPrivateUserMessageChannel,
  'decline-first-message': declineFirstMessage,
  'like-profile': likeProfile,
  'mark-all-notifs-read': markAllNotifsRead,
  'me/delete': deleteMe,
  'delete-unfinished-signup': deleteUnfinishedSignup,
  'get-prebuilt-profile': getPrebuiltProfileEndpoint,
  'claim-prebuilt-profile': claimPrebuiltProfile,
  'delete-prebuilt-profile': deletePrebuiltProfileEndpoint,
  'me/data': getUserDataExport,
  'me/private': getCurrentPrivateUser,
  'me/update': updateMe,
  'react-to-message': reactToMessage,
  'remove-pinned-photo': removePinnedPhoto,
  'save-subscription': saveSubscription,
  'save-subscription-mobile': saveSubscriptionMobile,
  'delete-subscription': deleteSubscription,
  'search-location': searchLocationEndpoint,
  'search-near-city': searchNearCity,
  'search-users': searchUsers,
  'set-channel-seen-time': setChannelLastSeenTime,
  'set-channel-typing': setChannelTyping,
  'set-compatibility-answer': setCompatibilityAnswer,
  'set-last-online-time': setLastOnlineTime,
  'ship-profiles': shipProfiles,
  'star-profile': starProfile,
  'update-notif-settings': updateNotifSettings,
  'update-options': updateOptions,
  'update-user-locale': updateUserLocale,
  'me/sync-email': syncEmail,
  'update-private-user-message-channel': updatePrivateUserMessageChannel,
  'update-profile': updateProfileEndpoint,
  'get-spaces': getSpaces,
  'join-space': joinSpace,
  'leave-space': leaveSpace,
  'update-space-paths': updateSpacePaths,
  'update-space-settings': updateSpaceSettings,
  'propose-space': proposeSpace,
  'get-space-members-admin': getSpaceMembersAdmin,
  'set-space-member-admin': setSpaceMemberAdmin,
  'request-space-verification': requestSpaceVerification,
  'get-space-verification-requests': getSpaceVerificationRequests,
  'decide-space-verification': decideSpaceVerification,
  'update-compatibility-question-pin': updateCompatibilityQuestionPin,
  'get-pinned-compatibility-questions': getPinnedCompatibilityQuestions,
  'get-connection-interests': getConnectionInterestsEndpoint,
  'get-profile-access': getProfileAccess,
  'request-profile-access': requestProfileAccess,
  'set-profile-access': setProfileAccess,
  'update-connection-interest': updateConnectionInterests,
  'user/by-id/:id': getUser,
  'user/by-id/:id/block': blockUser,
  'user/by-id/:id/unblock': unblockUser,
  vote: vote,
  'set-vote-mute': setVoteMute,
  'update-vote-status': updateVoteStatus,
  'get-vote-mute': getVoteMute,
  'validate-username': validateUsernameEndpoint,
  'llm-extract-profile': llmExtractProfileEndpoint,
  'transcribe-audio': transcribeAudio,
  // 'user/:username': getUser,
  // 'user/:username/lite': getDisplayUser,
  // 'user/by-id/:id/lite': getDisplayUser,
  'cancel-event': cancelEvent,
  'cancel-rsvp': cancelRsvp,
  'create-event': createEvent,
  'get-events': getEvents,
  'rsvp-event': rsvpEvent,
  'update-event': updateEvent,
  health: health,
  'app-versions': getAppVersions,
  stats: stats,
  'repo-stats': repoStats,
  'stats-badge': statsBadge,
  'unsubscribe/:token': unsubscribe,
  me: getMe,
  'get-user-and-profile': getUserAndProfileHandler,
  'get-profile': getProfileHandler,
  report: report,
}

Object.entries(handlers).forEach(([path, handler]) => {
  const api = API[path as APIPath]
  const cache = cacheController((api as any).cache)
  const url = pathWithPrefix(('/' + path) as APIPath)

  const apiRoute = [
    url,
    // Before the limiter, so that a browser can read a refusal: without these headers a 429 from
    // another origin reaches the page as a failed fetch with no status.
    allowCorsUnrestricted,
    // Before the body is read: a refused call is refused without parsing up to 20 MB of it.
    rateLimit(path as APIPath),
    // Endpoints that carry binary payloads (e.g. base64 audio) declare a larger `bodyLimit`.
    express.json({limit: (api as any).bodyLimit ?? '1mb'}),
    cache,
    typedEndpoint(path as any, handler as any),
    apiErrorHandler,
  ] as const

  if (api.method === 'POST') {
    app.post(...apiRoute)
  } else if (api.method === 'GET') {
    app.get(...apiRoute)
    // } else if (api.method === 'PUT') {
    //   app.put(...apiRoute)
  } else {
    throw new Error('Unsupported API method')
  }
})

// Cloud Run's liveness probe (see `liveness_probe` in main.tf and helpers/liveness.ts). Left out of the
// OpenAPI spec and the API schema: no client calls it, and it answers with nothing worth documenting.
// Sentry's uptime monitor calls it from outside too (docs/sentry.md), so it has to stay reachable
// without a key.
app.get(pathWithPrefix('/internal/livez'), livenessProbe)

// Internal Endpoints

/**
 * Gate for the scheduler-driven jobs below. Fails closed: with no `COMPASS_API_KEY` configured there
 * is no key that is right, rather than a missing header matching a missing variable, which is what
 * `apiKey !== process.env.COMPASS_API_KEY` used to allow. Constant-time comparison so the key cannot
 * be felt out byte by byte. Local runs skip it, as before.
 */
const requireInternalKey: RequestHandler = (req, res, next) => {
  if (IS_LOCAL) return next()
  const expected = process.env.COMPASS_API_KEY
  const given = req.header('x-api-key')
  if (!expected || !given) return res.status(401).json({error: 'Unauthorized'})
  const a = Buffer.from(given)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return res.status(401).json({error: 'Unauthorized'})
  }
  next()
}

app.post(
  pathWithPrefix('/internal/send-search-notifications'),
  requireInternalKey,
  async (_req, res) => {
    try {
      const result = await sendSearchNotifications()
      return res.status(200).json(result)
    } catch (err) {
      console.error('Failed to send notifications:', err)
      await sendDiscordMessage(
        'Failed to send [daily notifications](https://console.cloud.google.com/cloudscheduler?project=compass-130ba) for bookmarked searches...',
        'health',
      )
      return res.status(500).json({error: 'Internal server error'})
    }
  },
)

// Ages tick over at midnight rather than on save, so `profiles.age` needs a daily nudge (see
// refreshProfileAges). The daily search-alert job above already runs it — this is the same pass on
// its own, for scheduling it independently or catching up by hand after an outage. Running it twice
// costs nothing: it only touches rows whose cached age is wrong.
app.post(
  pathWithPrefix('/internal/refresh-profile-ages'),
  requireInternalKey,
  async (_req, res) => {
    try {
      const updated = await refreshProfileAges(createSupabaseDirectClient())
      return res.status(200).json({status: 'success', updated})
    } catch (err) {
      console.error('Failed to refresh profile ages:', err)
      await sendDiscordMessage('Failed to refresh profile ages...', 'health')
      return res.status(500).json({error: 'Internal server error'})
    }
  },
)

// Deletes the copied messages of reported conversations 30 days after their report was resolved
// (docs/reported-conversations.md). The daily search-alert job above runs it too, so it needs no
// schedule of its own; this route is for scheduling it independently or running it by hand.
app.post(
  pathWithPrefix('/internal/purge-reported-conversations'),
  requireInternalKey,
  async (_req, res) => {
    try {
      const purged = await purgeResolvedReportedConversations(createSupabaseDirectClient())
      return res.status(200).json({status: 'success', purged})
    } catch (err) {
      log.error('Failed to purge reported conversations', {err})
      await sendDiscordMessage(
        'Failed to delete the copies of resolved reported conversations...',
        'health',
      )
      return res.status(500).json({error: 'Internal server error'})
    }
  },
)

/**
 * The two automated outreach jobs. They partition the directory between them — above the nearby-count
 * threshold gets the personalised share email, below it gets Contact #E — and both refuse to touch
 * anyone already in a hand-written founder thread. Run them on separate schedules; running either
 * twice is harmless, since the send ledger is what decides, not the cadence.
 */
const internalOutreachJob = (
  path: string,
  run: (opts: {batchSize?: number; dryRun?: boolean}) => Promise<unknown>,
  failureMessage: string,
) =>
  // JSON parsing is per-route here rather than app-wide, so an internal endpoint that reads a body
  // has to ask for it explicitly. Without this `req.body` is undefined and every run silently uses
  // the default batch size.
  app.post(pathWithPrefix(path), requireInternalKey, express.json(), async (req, res) => {
    try {
      const batchSize = req.body?.batchSize ? Number(req.body.batchSize) : undefined
      const result = await run({batchSize, dryRun: !!req.body?.dryRun})
      return res.status(200).json(result)
    } catch (err) {
      console.error(failureMessage, err)
      await sendDiscordMessage(failureMessage, 'health')
      return res.status(500).json({error: 'Internal server error'})
    }
  })

internalOutreachJob(
  '/internal/send-city-number-emails',
  sendCityNumberEmails,
  'Failed to send city-number outreach emails...',
)

internalOutreachJob(
  '/internal/send-empty-room-emails',
  sendEmptyRoomEmails,
  'Failed to send empty-room (Contact #E) outreach emails...',
)

/**
 * Not outreach, but the same shape — a batch-capped, dry-runnable, key-protected job — so it shares
 * the wrapper. Daily: the grace period it enforces is a number quoted in an email, and a job that
 * runs less often keeps that promise late. See `sweepUnfinishedSignups` and
 * `common/unfinished-signups` for the rule.
 */
internalOutreachJob(
  '/internal/sweep-unfinished-signups',
  sweepUnfinishedSignups,
  'Failed to sweep unfinished sign-ups (notice + retention job)...',
)

/**
 * The one reminder about a first message left unanswered for three days (docs/waiting-answers.md).
 * The daily search-alert job runs it too, so it needs no schedule of its own; this route is for
 * scheduling it independently, a dry run, or running it by hand. Running it twice is harmless: a
 * conversation is claimed before its reminder goes out.
 */
internalOutreachJob(
  '/internal/send-answer-reminders',
  sendAnswerReminders,
  'Failed to send the reminders about unanswered first messages...',
)

/**
 * The daily check of the link import: reads one page of ours by each route the importer takes, with
 * no model call, and reports to the health channel what did not come back as written
 * (docs/profile-import.md). It answers 500 on a failure so that Cloud Scheduler shows the run as
 * failed; the body lists what failed either way.
 */
app.post(
  pathWithPrefix('/internal/check-profile-import'),
  requireInternalKey,
  async (_req, res) => {
    try {
      const result = await checkProfileImport()
      return res.status(result.failures.length ? 500 : 200).json(result)
    } catch (err) {
      log.error('Failed to run the profile import check', {err})
      await sendDiscordMessage('Failed to run the daily check of the profile import...', 'health')
      return res.status(500).json({error: 'Internal server error'})
    }
  },
)

// `/internal/send-search-notifications` is deliberately omitted from the public OpenAPI spec: it has no
// external consumer, and documenting it only advertises the `x-api-key` header and the scheduler surface.

const rootPath = pathWithPrefix('/')
app.get(
  rootPath,
  swaggerUi.setup(swaggerDocument, {
    customSiteTitle: 'Compass API Docs',
    customCssUrl: '/swagger.css',
    customJs: `
      const meta = document.createElement('meta');
      meta.name = 'viewport';
      meta.content = 'width=device-width, initial-scale=1';
      document.head.appendChild(meta);
    `,
  }),
)
app.use(rootPath, swaggerUi.serve)

app.use(express.static(path.join(__dirname, 'public')))

app.use(allowCorsUnrestricted, (req, res) => {
  if (req.method === 'OPTIONS') {
    res.status(200).send()
  } else {
    res
      .status(404)
      .set('Content-Type', 'application/json')
      .json({
        message: `This is the Compass API, but the requested route '${req.path}' does not exist. Please check your URL for any misspellings, the docs at https://api.compassmeet.com, or simply check the code at https://github.com/CompassConnections/Compass/blob/main/backend/api/src/app.ts.`,
      })
  }
})
