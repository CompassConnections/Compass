import {PromptDegeneracy, QuestionWithStats, RecomputeAllResult} from 'common/api/types' // mqp: very unscientific, just balancing our willingness to accept load
import {CompatibilityRankingEntry} from 'common/api/types'
import {
  arraybeSchema,
  contentSchema,
  dateSchema,
  ownImageUrl,
  profileSchema,
  zBoolean,
} from 'common/api/zod-types'
import {AppVersionsResponse} from 'common/app-routes'
import {
  ASSISTANT_BOX_PAGES,
  ASSISTANT_QUESTION_FILTERS,
  AssistantAnswer,
  AssistantQuestion,
  MAX_ASSISTANT_QUESTION_LENGTH,
  MIN_ASSISTANT_QUESTION_LENGTH,
} from 'common/assistant'
import {
  AdminBlogPost,
  BLOG_POST_STATUSES,
  BLOG_POSTS_PER_PAGE,
  BLOG_SLUG_REGEX,
  BlogPost,
  BlogPostSummary,
  MAX_BLOG_EXCERPT_LENGTH,
  MAX_BLOG_NOTIFICATION_LENGTH,
  MAX_BLOG_SLUG_LENGTH,
  MAX_BLOG_TITLE_LENGTH,
  MIN_BLOG_SLUG_LENGTH,
  MIN_BLOG_TITLE_LENGTH,
} from 'common/blog/blog'
import {
  JobApplication,
  MAX_APPLICATION_ABOUT_LENGTH,
  MAX_APPLICATION_AVAILABILITY_LENGTH,
  MAX_APPLICATION_PLAN_LENGTH,
  MAX_APPLICATION_RATE_LENGTH,
  OPEN_POSITIONS,
} from 'common/careers'
import {ChatMessage} from 'common/chat-message'
import {COMMENT_TYPES, type ProfileComment} from 'common/comment'
import {CONTACT_SENDER_FILTERS, ContactMessage} from 'common/contact'
import {DeletedAccount} from 'common/deletion'
import {
  AdminDonation,
  DONATION_PROVIDERS,
  DonorBadge,
  MAX_DONATION_NOTE_LENGTH,
  MAX_DONATION_USD,
} from 'common/donations'
import {
  MAX_CONTACT_EMAIL_LENGTH,
  MAX_CONTACT_NAME_LENGTH,
  MAX_CONTACT_SUBJECT_LENGTH,
} from 'common/envs/constants'
import {FeedItem, MAX_FEED_LIMIT} from 'common/feed/feed'
import {
  AdminExpense,
  EXPENSE_CATEGORIES,
  EXPENSE_CURRENCIES,
  MAX_EXPENSE_LABEL_LENGTH,
  MAX_EXPENSE_NOTE_LENGTH,
  MAX_EXPENSE_USD,
  PublicFinancials,
} from 'common/financials'
import {
  FORUM_CATEGORIES,
  FORUM_THREADS_PAGE_SIZE,
  type ForumCannotReplyReason,
  type ForumCategory,
  type ForumReply,
  type ForumThread,
  type ForumThreadSummary,
  MAX_FORUM_REPORT_LENGTH,
  MAX_FORUM_TITLE_LENGTH,
} from 'common/forum'
import {HEARD_ABOUT_CHANNELS} from 'common/heard-about'
import {type IpLookup, type StatedLocation} from 'common/ip-lookup'
import {MemberValueRanking} from 'common/member-value'
import {
  BAN_REASONS,
  type BanReason,
  type HoldCause,
  MAX_CHANNEL_MEMBERS,
} from 'common/moderation/ban'
import {ProfileGateIssues} from 'common/moderation/first-message'
import {StoredNotification} from 'common/notifications'
import {
  MAX_NEXT_ACTION_LENGTH,
  OUTREACH_STAGES,
  OutreachRow,
  OutreachStats,
} from 'common/outreach/outreach'
import {PhotoVerificationState} from 'common/photo-verification'
import {MAX_PLACE_LENGTH, MAX_PLACE_NOTE_LENGTH, PlaceSuggestion} from 'common/place-suggestions'
import {PREBUILT_PROFILE_TOKEN, type PrebuiltProfileView} from 'common/prebuilt-profiles'
import {CompatibilityScore} from 'common/profiles/compatibility-score'
import {MAX_COMPATIBILITY_QUESTION_LENGTH, OPTION_TABLES} from 'common/profiles/constants'
import {OptionNameVerdict, OptionSummary} from 'common/profiles/options'
import {Profile, ProfileRow, ProfileWithoutUser} from 'common/profiles/profile'
import {type ReplyStats} from 'common/profiles/reply-stats'
import {
  AdminSpotlight,
  HOME_SPOTLIGHT_LIMIT,
  MAX_SPOTLIGHT_ADMIN_NOTE_LENGTH,
  MAX_SPOTLIGHT_HEADLINE_LENGTH,
  MAX_SPOTLIGHT_QUOTE_CONTEXT_LENGTH,
  MAX_SPOTLIGHT_QUOTE_LENGTH,
  MAX_SPOTLIGHT_TAG_LENGTH,
  MAX_SPOTLIGHT_TAGS,
  MIN_SPOTLIGHT_QUOTE_LENGTH,
  PublicSpotlight,
  SPOTLIGHT_STATUSES,
  SpotlightCandidate,
} from 'common/profiles/spotlights'
import {type ProfileAccessEntry} from 'common/profiles/visibility'
import {
  REFERRAL_LEADERBOARD_LIMIT,
  ReferralCount,
  ReferralLeaderboard,
  ReferralTree,
} from 'common/referrals'
import {
  AdminReport,
  REPORT_RESOLUTION_NOTE_MAX,
  REPORT_STATUS_FILTERS,
  ReportedConversation,
} from 'common/reports'
import {REVIEW_MOMENTS, ReviewTrigger} from 'common/reviews/prompt'
import {SHARE_MOMENTS, SHARE_PLATFORMS, ShareTrigger} from 'common/share/prompt'
import {MAX_SIGNUP_SOURCE_LENGTH, type MemberSignupOrigin} from 'common/signup-source'
import {MAX_VERIFICATION_FILES, type SpaceVerificationRequestAdmin} from 'common/space-verification'
import {
  IMPACT_PATHS,
  RULE_SPACE_SLUGS,
  SPACE_SLUGS,
  type SpaceMemberAdmin,
  type SpaceMembership,
  type SpaceStatus,
} from 'common/spaces'
import {CountryCount, MEMBERSHIP_BADGES, RepoStats, ShieldsBadge, Stats} from 'common/stats' // mqp: very unscientific, just balancing our willingness to accept load
import {PrivateMessageChannel} from 'common/supabase/private-messages'
import {Row} from 'common/supabase/utils'
import {
  MAX_MODERATOR_NOTE_LENGTH,
  MAX_TESTIMONIAL_BODY_LENGTH,
  MAX_TESTIMONIAL_EXCERPT_LENGTH,
  MAX_TESTIMONIAL_HEADLINE_LENGTH,
  MIN_TESTIMONIAL_BODY_LENGTH,
  ModTestimonial,
  PublicTestimonial,
  TESTIMONIAL_STATUSES,
} from 'common/testimonials/testimonials'
import {PrivateUser, User} from 'common/user'
import {NOTIFICATION_PREFERENCE_TYPES} from 'common/user-notification-preferences'
import {arrify} from 'common/util/array'
import {STANCES, VOTE_STATUSES} from 'common/votes/constants'
import {z} from 'zod'

import {FullUser, HiddenProfile} from './user-types' // mqp: very unscientific, just balancing our willingness to accept load

// mqp: very unscientific, just balancing our willingness to accept load
// with user willingness to put up with stale data

// One value of where a new member came from (common/src/signup-source.ts): a `utm_*` tag or a host.
// Lowercased here as well as in the browser, so `EAForum` and `eaforum` are counted as one place.
const zSignupSourceValue = z.string().trim().toLowerCase().max(MAX_SIGNUP_SOURCE_LENGTH).optional()

// `z.string().url()` alone accepts any scheme, `javascript:` included.
const httpUrl = z
  .string()
  .url()
  .regex(/^https?:\/\//i, 'Must be an http(s) URL')

export const DEFAULT_CACHE_STRATEGY = 'public, max-age=5, stale-while-revalidate=10'

/**
 * The classes of the shared rate limiter. What each allows: CLASS_LIMITS in
 * backend/shared/src/rate-limit/limits.ts.
 */
export type RateLimitClass =
  | 'read'
  | 'directory'
  | 'write'
  | 'reach'
  | 'paid'
  | 'signup'
  | 'public'
  | 'none'

/**
 * Generic API endpoint schema configuration
 *
 * Defines the structure and behavior of API endpoints including HTTP method,
 * authentication requirements, request/response schemas, and metadata.
 */
export type APIGenericSchema = {
  /**
   * HTTP method for the endpoint
   * - GET: For data retrieval operations
   * - POST: For creating/updating resources or state-changing operations
   * - PUT: For idempotent updates (can be safely repeated)
   */
  method: 'GET' | 'POST' | 'PUT'

  /**
   * Authentication requirement flag
   * - true: Endpoint requires valid authentication token
   * - false: Endpoint is publicly accessible
   */
  authed: boolean

  /**
   * Rate limiting flag
   * When true, endpoint is subject to rate limiting based on configuration
   * @default false
   *
   * This is the older limiter, a count in the memory of each instance. It is what applies when
   * `RATE_LIMIT_MODE` is `off`, and when the shared limiter's store does not answer. Every route is
   * limited by the shared limiter whatever this says: see `rateLimit` below.
   */
  rateLimited?: boolean

  /**
   * The route's class in the shared rate limiter (docs/rate-limiting.md), when it is not the one its
   * method and `authed` give: `public` signed out, `read` for a signed-in GET, `write` for any other
   * signed-in call. The numbers of each class are in backend/shared/src/rate-limit/limits.ts.
   * `none` takes the route out of the limiter; a test lists the routes that say so.
   */
  rateLimit?: RateLimitClass

  /**
   * Maximum request body size, as an `express.json({limit})` value (e.g. '20mb').
   * Only needed for endpoints carrying binary payloads such as base64-encoded audio.
   * @default '1mb'
   */
  bodyLimit?: string

  /**
   * Zod schema for request validation
   * - For GET requests: Validates query parameters
   * - For POST/PUT requests: Validates request body
   */
  props: z.ZodType

  /**
   * Response type definition (JSON serializable)
   * Used for TypeScript typing and API documentation generation
   */
  returns?: z.ZodType | Record<string, any>

  /**
   * Cache-Control header value
   * Controls caching behavior for GET endpoints
   * @example 'public, max-age=60'
   */
  cache?: string

  /**
   * Human-readable summary of the endpoint
   * Used in API documentation
   */
  summary?: string

  /**
   * Tag for organizing endpoints in documentation
   * Groups related endpoints together
   */
  tag?: string

  /**
   * Deprecation information for legacy endpoints
   * Provides migration guidance for deprecated APIs
   */
  deprecation?: {
    /** Flag indicating if endpoint is deprecated */
    deprecated: boolean
    /** Path to replacement endpoint if available */
    migrationPath?: string
    /** Date when endpoint will be removed */
    sunsetDate?: string
  }
}

let _apiTypeCheck: {[x: string]: APIGenericSchema}

export const API = (_apiTypeCheck = {
  /**
   * Health check endpoint
   * Returns server status information for monitoring and debugging
   *
   * @example
   * ```json
   * {
   *   "message": "Server is working.",
   *   "uid": "user123",
   *   "version": "1.2.3",
   *   "git": {
   *     "revision": "abc123",
   *     "commitDate": "2023-01-01T00:00:00Z"
   *   }
   * }
   * ```
   */
  health: {
    method: 'GET',
    authed: false,
    rateLimit: 'none',
    rateLimited: false,
    props: z.object({}),
    returns: {} as {
      message: 'Server is working.'
      uid?: string
      version?: string
      git?: {
        revision?: string
        commitDate?: string
        author?: string
        message?: string
      }
    },
    summary: 'Check whether the API server is running',
    tag: 'General',
  },
  /**
   * Get platform statistics
   * Returns public statistics about the platform including user count and other metrics
   *
   * @returns Object containing various platform statistics
   */
  stats: {
    method: 'GET',
    authed: false,
    rateLimited: true,
    // `space`: the same numbers counted over the members of one space only (the /stats filter).
    props: z.object({space: z.enum(SPACE_SLUGS).optional()}).strict(),
    cache: 'public, max-age=60',
    returns: {} as Stats,
    summary: 'Get platform statistics, for all of Compass or for one space',
    tag: 'General',
  },
  /**
   * Get open-source repository activity
   * Proxies a small slice of the GitHub API so the about page can evidence the "community owned"
   * claim. Proxied rather than called from the browser because unauthenticated GitHub is limited to
   * 60 requests/hour per IP, which a public page would exhaust.
   *
   * @returns Contributor / commit / star counts, or nulls when GitHub is unreachable
   */
  'repo-stats': {
    method: 'GET',
    authed: false,
    rateLimited: true,
    props: z.object({}),
    cache: 'public, max-age=3600',
    returns: {} as RepoStats,
    summary: 'Get open-source repository activity',
    tag: 'General',
  },
  /**
   * Get the supported versions of the Android and iOS apps
   * Per platform: the minimum version that may still be used (below it the app blocks until the
   * member updates), the recommended one (below it the app suggests updating) and the latest one in
   * the store. The apps read it at start and on every resume; browsers never do. Served from
   * constants in `common/src/app-version.ts`, so raising a threshold needs no new app build. See
   * docs/app-updates.md.
   *
   * Clients must read it leniently: a field this client does not know is ignored, and a missing or
   * malformed one must never block an app.
   *
   * `routes` lists every page of the web build with the app version it first shipped in
   * (`common/src/app-routes.ts`). An app sent to an address it has no page for reads it to tell a
   * page from a newer release ("update to see this") apart from a dead address ("not found").
   *
   * @returns The thresholds for `android` and `ios`, each as `{minimum, recommended, latest}`, and
   *   `routes`, a map from page name (`/blog/[slug]`) to version
   */
  'app-versions': {
    method: 'GET',
    authed: false,
    rateLimited: true,
    props: z.object({}),
    // Short: a raised minimum should reach a resumed app within a minute.
    cache: 'public, max-age=60',
    returns: {} as AppVersionsResponse,
    summary: 'Get the minimum, recommended and latest versions of the Android and iOS apps',
    tag: 'General',
  },
  /**
   * Get the membership as a shields.io badge
   * The member count ("1100+ members", `badge=members`, the default) or the arrivals of the last 30
   * days ("80+ joining every month", `badge=joining`), rounded down, in the JSON shields.io draws an "endpoint"
   * badge from. The two badges at the top of the repository's README read it, so the figures there
   * are live and never typed by hand.
   *
   * @returns A shields.io endpoint-badge object
   */
  'stats-badge': {
    method: 'GET',
    authed: false,
    rateLimited: true,
    props: z.object({badge: z.enum(MEMBERSHIP_BADGES).optional()}),
    cache: 'public, max-age=3600',
    returns: {} as ShieldsBadge,
    summary: 'Get the member count or the monthly arrivals as a shields.io badge',
    tag: 'General',
  },
  /**
   * Get Supabase JWT token
   * Returns a JWT token for authenticated clients to access Supabase directly
   * Requires Firebase authentication
   *
   * @returns JWT token string for Supabase authentication
   * @security Requires Firebase authentication token
   */
  'get-supabase-token': {
    method: 'GET',
    authed: true,
    rateLimited: false,
    props: z.object({}),
    returns: {} as {jwt: string},
    summary: 'Return a Supabase JWT for authenticated clients',
    tag: 'Authentication',
  },
  /**
   * Mark all notifications as read
   * Updates all unread notifications for the authenticated user to read status
   *
   * @security Requires user authentication
   * @returns Success confirmation with count of notifications marked read
   */
  'mark-all-notifs-read': {
    method: 'POST',
    authed: true,
    rateLimited: false,
    props: z.object({}),
    summary: 'Mark all user notifications as read',
    tag: 'Notifications',
  },
  // 'user/:username': {
  //   method: 'GET',
  //   authed: false,
  //   rateLimited: false,
  //   cache: DEFAULT_CACHE_STRATEGY,
  //   returns: {} as FullUser,
  //   props: z.object({username: z.string()}).strict(),
  //   summary: 'Get full public profile by username',
  // },
  // 'user/:username/lite': {
  //   method: 'GET',
  //   authed: false,
  //   rateLimited: false,
  //   cache: DEFAULT_CACHE_STRATEGY,
  //   returns: {} as DisplayUser,
  //   props: z.object({username: z.string()}).strict(),
  //   summary: 'Get lightweight public profile by username',
  // },
  /**
   * Get user profile by ID
   * Retrieves complete profile information for a specific user
   *
   * @param id - User ID to retrieve profile for
   * @security Requires authentication (to protect user privacy)
   * @returns Full user profile including public and member-only information
   * @cache Publicly cacheable with revalidation
   */
  'user/by-id/:id': {
    method: 'GET',
    authed: true,
    rateLimit: 'directory',
    rateLimited: true,
    cache: DEFAULT_CACHE_STRATEGY,
    returns: {} as FullUser,
    props: z.object({id: z.string()}).strict(),
    summary: 'Get full profile by user ID',
    tag: 'Users',
  },
  // 'user/by-id/:id/lite': {
  //   method: 'GET',
  //   authed: false,
  //   rateLimited: false,
  //   cache: DEFAULT_CACHE_STRATEGY,
  //   returns: {} as DisplayUser,
  //   props: z.object({id: z.string()}).strict(),
  //   summary: 'Get lightweight profile by user ID',
  // },
  /**
   * Block a user
   * Prevents a user from contacting or viewing the authenticated user's profile
   *
   * @param id - User ID to block
   * @security Requires user authentication
   * @returns Confirmation of block action
   */
  'user/by-id/:id/block': {
    method: 'POST',
    authed: true,
    rateLimit: 'reach',
    rateLimited: true,
    props: z.object({id: z.string()}).strict(),
    summary: 'Block a user by their ID',
    tag: 'Users',
  },

  /**
   * Unblock a user
   * Removes blocking restriction on a previously blocked user
   *
   * @param id - User ID to unblock
   * @security Requires user authentication
   * @returns Confirmation of unblock action
   */
  'user/by-id/:id/unblock': {
    method: 'POST',
    authed: true,
    rateLimit: 'reach',
    rateLimited: true,
    props: z.object({id: z.string()}).strict(),
    summary: 'Unblock a user by their ID',
    tag: 'Users',
  },
  'ban-user': {
    method: 'POST',
    authed: true,
    rateLimited: false,
    props: z
      .object({
        userId: z.string(),
        unban: z.boolean().optional(),
        // Why they are being banned; decides what the member is told. Defaults to a provisional
        // 'under_review' hold, so a moderator has to opt in to the permanent copy.
        reason: z.enum(BAN_REASONS).optional(),
      })
      .strict(),
    summary: 'Ban or unban a user',
    tag: 'Admin',
  },
  'delete-account-admin': {
    method: 'POST',
    authed: true,
    rateLimited: false,
    props: z.object({userId: z.string().min(1).max(128)}).strict(),
    returns: {} as {username: string},
    summary:
      "Delete someone else's account for good: its data, its files and its login. For a test account, or a member who asked and cannot sign in. Admins only.",
    tag: 'Admin',
  },
  'require-photo-verification': {
    method: 'POST',
    authed: true,
    rateLimited: false,
    props: z
      .object({
        userId: z.string(),
        // False takes the requirement back, and lifts the hold it placed.
        require: z.boolean(),
      })
      .strict(),
    returns: {} as {success: true},
    summary:
      'Moderators: hold an account until its main photo is verified with a live selfie, or take that back',
    tag: 'Admin',
  },
  'get-photo-verification': {
    method: 'GET',
    authed: true,
    rateLimited: true,
    props: z.object({}).strict(),
    returns: {} as PhotoVerificationState,
    summary:
      "The caller's photo verification: whether their main photo is verified, their latest attempt (settled with the provider if it was still pending) and the attempts left today",
    tag: 'Profiles',
  },
  'start-photo-verification': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z
      .object({
        // The member ticked the consent box: a selfie is biometric data, so it is asked each time.
        consent: z.literal(true),
      })
      .strict(),
    returns: {} as {url: string},
    summary:
      "Start a photo verification: returns the provider's page, where the member takes a live selfie that is compared with their main photo",
    tag: 'Profiles',
  },
  'photo-verification-webhook': {
    method: 'POST',
    authed: false,
    rateLimited: true,
    // The provider's webhook. Only the session id is read, as a cue to ask the provider itself for
    // the decision: nothing else in the body is trusted, so it needs no signature.
    props: z.object({session_id: z.string().max(100)}).passthrough(),
    returns: {} as {received: true},
    summary:
      "The verification provider's webhook: settles the session it names by asking the provider for its decision",
    tag: 'Profiles',
  },
  'get-ban-status': {
    method: 'GET',
    authed: true,
    rateLimited: true,
    props: z.object({userId: z.string()}).strict(),
    // Why a member is banned or on hold, for the moderator's bar on their profile: the stored reason,
    // and the cause of a hold (a signup from a VPN network, a photo verification waited for, reports,
    // a limit on conversations), which the profile does not carry. Moderators and administrators.
    returns: {} as {
      banned: boolean
      banReason: BanReason | null
      holdCause: HoldCause | null
      // Who asked for the photo verification, when that is the hold.
      holdPlacedBy: {name: string; username: string} | null
    },
    summary: 'Why a member is banned or on hold: the reason and the cause of the hold. Staff only.',
    tag: 'Admin',
  },
  'get-private-user-admin': {
    method: 'GET',
    authed: true,
    rateLimited: false,
    props: z.object({userId: z.string()}).strict(),
    // Email, signup IP and device token — for checking a suspicious account against others. Admins
    // only, not mods: none of it is needed to take content down.
    // `signupOrigin` is how they arrived (common/src/signup-source.ts): the tags and site of the
    // link, who invited them and where they said they heard of Compass. Null only when there is no
    // such member.
    // `ipLookup` is what an outside provider says of the signup IP (common/src/ip-lookup.ts): its
    // place, its network, VPN or proxy, a risk number. Null when there is no address or the lookup
    // failed. `statedLocation` is the place on the profile and the distance between the two.
    returns: {} as {
      privateUser: PrivateUser | null
      signupOrigin: MemberSignupOrigin | null
      ipLookup: IpLookup | null
      statedLocation: StatedLocation | null
    },
    summary:
      "Get a user's private info (email, signup IP and what a lookup says of it, device, where they signed up from). Admin only.",
    tag: 'Admin',
  },
  'create-user-and-profile': {
    method: 'POST',
    authed: true,
    rateLimit: 'signup',
    rateLimited: true,
    returns: {} as {user: User; privateUser: PrivateUser; profile: any},
    props: z
      .object({
        deviceToken: z.string().optional(),
        locale: z.string().optional(),
        username: z.string().min(1),
        name: z.string().min(1),
        profile: profileSchema,
        // Sign-up from a space's landing page (docs/spaces.md §7): the member is registered in the
        // space in the same transaction as the profile. `openToAll` is their answer to "are you also
        // open to meeting people outside this space?" and sets who can find them.
        space: z
          .object({
            slug: z.enum(SPACE_SLUGS),
            paths: z.array(z.enum(IMPACT_PATHS)).optional(),
            openToAll: zBoolean.optional(),
          })
          .optional(),
        // Spaces the visitor chose to join from a prompt in the ordinary sign-up form (ticking vegan,
        // picking causes; docs/spaces.md §7.2), joined in the same transaction. Unlike `space` they
        // ask nothing about who can find the member, which stays everyone.
        alsoJoin: z
          .array(
            z.object({
              slug: z.enum(SPACE_SLUGS),
              paths: z.array(z.enum(IMPACT_PATHS)).optional(),
            }),
          )
          .max(SPACE_SLUGS.length)
          .optional(),
        interests: arraybeSchema.optional(),
        causes: arraybeSchema.optional(),
        work: arraybeSchema.optional(),
        // "Where did you hear about Compass?" on the name step (common/src/place-suggestions.ts).
        // Optional: store builds from before it do not send it. Stored in `place_suggestions`, never
        // on the profile, and only when something was written.
        heardAbout: z.string().trim().max(MAX_PLACE_LENGTH).optional(),
        // The same question, asked in steps (common/src/heard-about.ts): the channel they tapped
        // ("Facebook"), with `heardAbout` above then holding the group or subreddit, and which post
        // when they said. Both optional, as above. `place_suggestions.channel` and `.note`.
        heardAboutChannel: z.enum(HEARD_ABOUT_CHANNELS).optional(),
        heardAboutPost: z.string().trim().max(MAX_PLACE_NOTE_LENGTH).optional(),
        // The `utm_*` tags of the link the visitor followed and the site it was on, read on the page
        // they landed on (common/src/signup-source.ts). Optional, and left out by the web when there
        // is none: store builds from before it do not send it. Stored in `signup_sources`, never on
        // the profile.
        signupSource: z
          .object({
            utmSource: zSignupSourceValue,
            utmMedium: zSignupSourceValue,
            utmCampaign: zSignupSourceValue,
            utmContent: zSignupSourceValue,
            referringHost: zSignupSourceValue,
          })
          .strict()
          .optional(),
      })
      .strict(),
    summary: 'Create a new user and profile in a single transaction',
    tag: 'Users',
  },
  report: {
    method: 'POST',
    authed: true,
    rateLimit: 'reach',
    rateLimited: true,
    props: z
      .object({
        contentOwnerId: z.string(),
        contentType: z.enum(['user', 'comment', 'contract']),
        contentId: z.string(),
        description: z.string().optional(),
        parentId: z.string().optional(),
        parentType: z.enum(['contract', 'post', 'user', 'vote']).optional(),
        // A 1:1 conversation the reporter chose to attach (docs/reported-conversations.md). Both
        // participants must be in it; its messages are copied as they stand, for an admin to read.
        channelId: z.number().int().positive().optional(),
        // The message the reporter chose "Report" on. Only with `channelId`, and in that channel.
        messageId: z.number().int().positive().optional(),
      })
      .strict(),
    returns: {} as any,
    summary: 'Submit a report for content or a user',
    tag: 'Moderation',
  },
  me: {
    method: 'GET',
    authed: true,
    rateLimited: false,
    cache: DEFAULT_CACHE_STRATEGY,
    props: z.object({}),
    returns: {} as FullUser,
    summary: 'Get the authenticated user full data',
    tag: 'Users',
  },
  'get-user-and-profile': {
    method: 'GET',
    authed: false,
    rateLimit: 'directory',
    rateLimited: true,
    props: z.object({
      username: z.string().min(1),
    }),
    returns: {} as {user: User | null | undefined; profile: ProfileWithoutUser | null | undefined},
    summary: 'Get user and profile data by username (members-only profiles are redacted)',
    tag: 'Users',
  },
  /**
   * The same lookup as `get-user-and-profile`, for a caller that is signed in.
   *
   * Members-only profiles — the default on this site — reach an anonymous reader as a display name
   * and nothing else, so the client needs a read that is declared to require a session rather than
   * one that merely tolerates it. This is also the only path that returns a member's own
   * `birth_date`.
   */
  'get-profile': {
    method: 'GET',
    authed: true,
    rateLimit: 'directory',
    rateLimited: true,
    props: z.object({
      username: z.string().min(1),
      // Your own profile as a visitor, a member, or someone you approved would receive it. Ignored
      // for anyone else's profile.
      viewAs: z.enum(['public', 'member', 'connected']).optional(),
      // Also attach `reply_stats`: how this member answers first messages (docs/first-messages.md,
      // "Reply statistics"). Asked for by the profile page and the composer only, since it is one more
      // query on every profile view.
      withReplyStats: zBoolean.optional(),
    }),
    returns: {} as {
      user: User | null | undefined
      profile:
        | (ProfileWithoutUser & {
            reply_stats?: ReplyStats | null
            // The caller would have to be verified in the Impact space to write first (docs/spaces.md §5.3).
            needs_verification_to_write?: boolean
            // The caller would need a verified main photo to write first (docs/photo-verification.md §5.2).
            needs_verified_photo_to_write?: boolean
            // False when the caller cannot write to the member, who is only open to their space (§6).
            can_reach?: boolean
          })
        | null
        | undefined
    },
    summary: 'Get full user and profile data by username, for signed-in members',
    tag: 'Users',
  },
  'me/data': {
    method: 'GET',
    authed: true,
    rateLimited: true,
    props: z.object({}),
    // Full JSON export of the user's data, including
    // profile, private user, answers, messages, endorsements, bookmarks, etc.
    // We deliberately keep this loosely typed as it's meant for export/inspection.
    returns: {} as Record<string, any>,
    summary: 'Download all data for the authenticated user as JSON',
    tag: 'Users',
  },
  'me/update': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z.object({
      name: z.string().trim().min(1).optional(),
      username: z.string().trim().min(1).optional(),
      avatarUrl: ownImageUrl.optional(),
    }),
    returns: {} as FullUser,
    summary: 'Update authenticated user profile and settings',
    tag: 'Users',
  },
  'update-profile': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    // The referrer is set once, at signup. Being editable afterwards would let a member credit
    // themselves or anyone else in the referral stats.
    props: profileSchema
      .omit({referred_by_username: true})
      .partial()
      .extend({
        // What should happen when this save takes a space-only member out of their last space, by
        // unticking vegan (docs/spaces.md §4). Without it such a save is refused with
        // `SPACE_EXIT_CHOICE_REQUIRED`, so the change is never silent.
        space_exit: z.enum(['open', 'pause']).optional(),
        // Join the Vegan space with this save: the member ticked vegan and said yes to the space
        // offered under the diet field, before the tick was saved (docs/spaces.md §7.2). The rule is
        // checked against the profile as this save leaves it; a save that does not meet it joins
        // nothing and is not refused.
        // One space or several: a save can tick vegan and covid-conscious at once. The single slug is
        // what clients sent while the Vegan space was the only one joined this way.
        space_join: z
          .union([
            z.enum(RULE_SPACE_SLUGS),
            z.array(z.enum(RULE_SPACE_SLUGS)).max(RULE_SPACE_SLUGS.length),
          ])
          .optional(),
      }),
    returns: {} as ProfileRow,
    summary:
      'Update profile fields for the authenticated user. `interests`, `causes` and `work` (option ids or new names) are written in the same transaction, so a form save is one request and one compatibility recompute.',
    tag: 'Profiles',
  },
  // Spaces (docs/spaces.md). The spaces themselves are defined in `common/spaces`; these endpoints
  // are about one member's place in them.
  'get-spaces': {
    method: 'GET',
    authed: false,
    rateLimited: true,
    props: z.object({}).strict(),
    returns: {} as {
      spaces: SpaceStatus[]
      /** The caller's "who can find me" setting. Absent when signed out. */
      discoverableOutsideSpaces?: boolean
    },
    summary:
      'Each space with its member count (where large enough to show) and, for a signed-in caller, where they stand with it: member, able to join, or not.',
    tag: 'Spaces',
  },
  'join-space': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z
      .object({
        space: z.enum(SPACE_SLUGS),
        // Impact: the paths the member picks when confirming the statement. At least one.
        paths: z.array(z.enum(IMPACT_PATHS)).max(IMPACT_PATHS.length).optional(),
        // `invited` when the member accepted a prompt, `self` from settings or /spaces.
        source: z.enum(['invited', 'self']).optional().default('self'),
      })
      .strict(),
    returns: {} as {membership: SpaceMembership},
    summary:
      'Join a space the caller meets the rule of. Never changes who can find them. Refused for 3 months after a moderator removed them.',
    tag: 'Spaces',
  },
  'leave-space': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z
      .object({
        space: z.enum(SPACE_SLUGS),
        // Required when the caller is space-only and this is their last space: be shown to everyone
        // on Compass, or pause the profile. Without it such a call is refused with
        // `SPACE_EXIT_CHOICE_REQUIRED` and nothing changes.
        exit: z.enum(['open', 'pause']).optional(),
      })
      .strict(),
    returns: {} as {status: 'success'},
    summary: 'Leave a space, with immediate effect.',
    tag: 'Spaces',
  },
  'update-space-paths': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z
      .object({
        space: z.enum(SPACE_SLUGS),
        paths: z.array(z.enum(IMPACT_PATHS)).min(1).max(IMPACT_PATHS.length),
      })
      .strict(),
    returns: {} as {membership: SpaceMembership},
    summary: 'Change the paths a member of the Impact space shows on their card.',
    tag: 'Spaces',
  },
  'update-space-settings': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z
      .object({
        space: z.enum(SPACE_SLUGS),
        // Only members verified in this space can start a conversation with the caller. Offered in
        // a verifiable space only (Impact).
        verifiedSendersOnly: z.boolean(),
      })
      .strict(),
    returns: {} as {membership: SpaceMembership},
    summary:
      "Change the caller's own settings in a space they are in: whether only verified members of it can write to them first. Conversations that exist are untouched.",
    tag: 'Spaces',
  },
  'propose-space': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z
      .object({
        whoFor: z.string().trim().min(3).max(300),
        why: z.string().trim().min(10).max(2000),
      })
      .strict(),
    returns: {} as {status: 'success'},
    summary: 'Propose a new space from the /spaces page. Read by a person.',
    tag: 'Spaces',
  },
  'get-space-members-admin': {
    method: 'GET',
    authed: true,
    rateLimited: false,
    props: z
      .object({
        space: z.enum(SPACE_SLUGS).optional(),
        // One member's rows, for the admin tools on a profile.
        userId: z.string().optional(),
      })
      .strict(),
    returns: {} as {members: SpaceMemberAdmin[]},
    summary: 'Members of the spaces with source, dates and verification. Admins only.',
    tag: 'Spaces',
  },
  'set-space-member-admin': {
    method: 'POST',
    authed: true,
    rateLimited: false,
    props: z
      .object({
        userId: z.string(),
        space: z.enum(SPACE_SLUGS),
        // `add` puts the member in the space (source `moved`) or updates their paths. `remove` takes
        // them out and blocks rejoining for 3 months, as an upheld report does. `delete` takes them
        // out with no block, to undo a mistake.
        action: z.enum(['add', 'remove', 'delete']),
        paths: z.array(z.enum(IMPACT_PATHS)).optional(),
        // Verifying without a request (docs/spaces.md §5.2): the paths the moderator confirms. An
        // empty array removes the verification; leaving it out changes nothing.
        verifiedPaths: z.array(z.enum(IMPACT_PATHS)).optional(),
        note: z.string().max(1000).optional(),
        // Off for a correction that should not send the notice, email and push again.
        notify: zBoolean.optional().default(true),
      })
      .strict(),
    returns: {} as {status: 'success'},
    summary:
      'Add a member to a space by hand, verify them, or remove them. Admins only. Adding never changes who can find the member.',
    tag: 'Spaces',
  },
  'request-space-verification': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z
      .object({
        space: z.enum(SPACE_SLUGS),
        // The path the evidence shows.
        path: z.enum(IMPACT_PATHS),
        // Their LinkedIn profile: the main way a request is checked, asked for first. An address on
        // linkedin.com, with or without `https://`.
        linkedinUrl: z.string().trim().max(2000).optional(),
        evidenceUrl: z.string().trim().max(2000).optional(),
        // Paths in the private bucket, under the caller's own `private-images/<uid>/verification/`.
        evidenceFiles: z.array(z.string().max(500)).max(MAX_VERIFICATION_FILES).optional(),
        // Free text: receipts do not show income, so the 10% is checked against what is stated.
        statedIncome: z.string().trim().max(200).optional(),
        note: z.string().trim().max(1000).optional(),
      })
      .strict(),
    returns: {} as {status: 'success'},
    summary:
      'Ask for the Verified badge of a space, with private evidence: a LinkedIn profile, another link or uploaded files, at least one of them. Replaces a request still waiting.',
    tag: 'Spaces',
  },
  'get-space-verification-requests': {
    method: 'GET',
    authed: true,
    rateLimited: false,
    props: z.object({}).strict(),
    returns: {} as {
      requests: SpaceVerificationRequestAdmin[]
      count: number
      /** How long the oldest request has waited, in days. Null when the queue is empty. */
      oldestAgeDays: number | null
    },
    summary:
      'Verification requests waiting for a decision, oldest first, with signed links to the evidence files. Admins only.',
    tag: 'Spaces',
  },
  'decide-space-verification': {
    method: 'POST',
    authed: true,
    rateLimited: false,
    props: z
      .object({
        requestId: z.coerce.number().int(),
        approve: z.boolean(),
        // Told to the member. Required to decline.
        reason: z.string().trim().max(1000).optional(),
      })
      .strict(),
    returns: {} as {status: 'success'},
    summary:
      'Approve or decline a verification request. Admins only. Either way the evidence is deleted and the member is told.',
    tag: 'Spaces',
  },
  'get-profile-access': {
    method: 'GET',
    authed: true,
    rateLimited: false,
    props: z.object({
      // Another member, to also get how approvals stand between the caller and them.
      userId: z.string().optional(),
    }),
    returns: {} as {
      approved: ProfileAccessEntry[]
      requests: ProfileAccessEntry[]
      pair?: {
        approvedByMe: boolean
        requestedOfMe: boolean
        myRequest: 'approved' | 'requested' | 'none'
        /** The other member has written to the caller, so the caller may request access. */
        canRequest: boolean
        /** The caller may add the other member to their circle (see `set-profile-access`). */
        canAdd: boolean
      }
    },
    summary:
      'Members the caller has approved to see the profile fields kept for approved people, and pending requests',
    tag: 'Profiles',
  },
  'request-profile-access': {
    method: 'POST',
    authed: true,
    rateLimit: 'reach',
    rateLimited: true,
    props: z.object({userId: z.string()}).strict(),
    returns: {} as {status: 'approved' | 'requested'},
    summary:
      'Ask a member to approve the caller for the profile fields they keep for approved people',
    tag: 'Profiles',
  },
  'set-profile-access': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z
      .object({
        userId: z.string(),
        action: z.enum(['approve', 'revoke', 'dismiss']),
      })
      .strict(),
    returns: {} as {status: 'approved' | 'none'},
    summary:
      'Approve a member for the profile fields kept for approved people, revoke that, or dismiss their request',
    tag: 'Profiles',
  },
  'get-connection-interests': {
    method: 'GET',
    authed: true,
    rateLimited: false,
    props: z.object({
      targetUserId: z.string(),
    }),
    returns: {} as {
      interests: string[]
      targetInterests: string[]
    },
    summary: 'Get connection preferences for a user or another user',
    tag: 'Profiles',
  },
  'update-connection-interest': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z.object({
      targetUserId: z.string(),
      connectionType: z.string(),
      seeking: z.boolean(),
    }),
    returns: {} as {success: boolean},
    summary: 'Update connection preference for the authenticated user',
    tag: 'Profiles',
  },
  'update-notif-settings': {
    method: 'POST',
    authed: true,
    rateLimited: false,
    props: z.object({
      type: z.enum(NOTIFICATION_PREFERENCE_TYPES),
      medium: z.enum(['email', 'browser', 'mobile']),
      enabled: z.boolean(),
    }),
    summary: 'Update a notification preference for the user',
    tag: 'Notifications',
  },
  'delete-unfinished-signup': {
    method: 'POST',
    authed: false,
    rateLimited: true,
    props: z.object({
      // 32 random bytes, hex. Anything else is not a token we issued.
      token: z.string().regex(/^[0-9a-f]{64}$/),
    }),
    returns: {} as {status: 'deleted' | 'gone' | 'has_account'},
    summary: 'Delete a login that never became an account, using the token from its notice email',
    tag: 'Users',
  },
  // The draft profiles built from a public doc, offered by email (docs/prebuilt-profiles.md). All three
  // are POST: the token is a credential, and the query string of a GET ends up in request logs.
  'get-prebuilt-profile': {
    method: 'POST',
    authed: false,
    rateLimited: true,
    props: z.object({token: z.string().regex(PREBUILT_PROFILE_TOKEN)}).strict(),
    returns: {} as PrebuiltProfileView,
    summary: 'Read the draft profile a link in an email opens',
    tag: 'Profiles',
  },
  'claim-prebuilt-profile': {
    method: 'POST',
    authed: true,
    rateLimit: 'signup',
    rateLimited: true,
    props: z.object({token: z.string().regex(PREBUILT_PROFILE_TOKEN)}).strict(),
    returns: {} as PrebuiltProfileView,
    summary: 'Take over a draft profile while signing up, photos included',
    tag: 'Profiles',
  },
  'delete-prebuilt-profile': {
    method: 'POST',
    authed: false,
    rateLimited: true,
    props: z.object({token: z.string().regex(PREBUILT_PROFILE_TOKEN)}).strict(),
    returns: {} as {status: 'deleted' | 'gone'},
    summary: 'Delete a draft profile, using the token from its email',
    tag: 'Profiles',
  },
  'unsubscribe/:token': {
    method: 'POST',
    authed: false,
    rateLimited: true,
    props: z.object({
      token: z.string(),
      'List-Unsubscribe': z.string().optional(),
    }),
    returns: {} as {success: boolean},
    summary: 'Unsubscribe from email notifications using a token',
    tag: 'Notifications',
  },
  'update-user-locale': {
    method: 'POST',
    authed: true,
    rateLimited: false,
    props: z.object({
      locale: z.string(),
    }),
    summary: "Update the user's preferred locale",
    tag: 'Users',
  },
  /**
   * Copy the sign-in email into the member's private record
   * Changing the address in settings changes it at Firebase only, while every notification email is
   * sent to the copy in `private_users`, taken at sign-up. The settings page calls this right after
   * the change. It takes no address: the server reads it from Firebase, so a member cannot point
   * their notifications at an address they have not signed in with.
   */
  'me/sync-email': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z.object({}),
    summary: "Copy the sign-in email into the member's private record",
    tag: 'Users',
  },
  'me/delete': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z
      .object({
        reasonCategory: z.string().nullable().optional(),
        reasonDetails: z.string().optional(),
        /**
         * A parting testimonial, offered when the stated reason is that they found someone here.
         *
         * Carried on the deletion call rather than posted separately because the account is destroyed
         * moments later: two calls means a window where the delete succeeds and the testimonial is
         * rejected for having no author, which loses the one thing worth keeping.
         */
        testimonial: z
          .object({
            body: z
              .string()
              .trim()
              .min(MIN_TESTIMONIAL_BODY_LENGTH)
              .max(MAX_TESTIMONIAL_BODY_LENGTH),
            headline: z.string().trim().max(MAX_TESTIMONIAL_HEADLINE_LENGTH).nullable().optional(),
            rating: z.number().int().min(1).max(5).nullable().optional(),
            showAuthor: zBoolean.optional(),
          })
          .strict()
          .optional(),
        /**
         * "Email me once in a few months to ask how it's going." Consent to keep the account's email
         * address past the deletion, for that one message. A flag rather than an address: the server
         * uses the address already on the account, so this cannot be used to enrol someone else.
         */
        followUpEmailConsent: zBoolean.optional(),
      })
      .strict(),
    summary: 'Delete the authenticated user account',
    tag: 'Users',
  },
  'me/private': {
    method: 'GET',
    authed: true,
    rateLimited: false,
    props: z.object({}),
    returns: {} as PrivateUser,
    summary: 'Get private user data for the authenticated user',
    tag: 'Users',
  },
  'search-users': {
    method: 'GET',
    authed: true,
    rateLimit: 'directory',
    rateLimited: true,
    cache: DEFAULT_CACHE_STRATEGY,
    returns: [] as FullUser[],
    props: z
      .object({
        term: z.string(),
        limit: z.coerce.number().gte(0).lte(20).default(5),
        page: z.coerce.number().gte(0).default(0),
      })
      .strict(),
    summary: 'Search users by term with pagination',
    tag: 'Users',
  },
  'compatible-profiles': {
    method: 'GET',
    authed: true,
    rateLimited: true,
    // The caller's own id. Any other id is answered with an empty map, except for an administrator:
    // a score belongs to the two members of the pair (`mayUseCompatibilityOf`).
    props: z.object({userId: z.string()}),
    returns: {} as {
      // profile: Profile
      // compatibleProfiles: Profile[]
      profileCompatibilityScores: {
        [userId: string]: CompatibilityScore
      }
    },
    summary: "The caller's compatibility scores with the members whose profile they can open",
    tag: 'Profiles',
  },
  'remove-pinned-photo': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    returns: {success: true},
    props: z
      .object({
        userId: z.string(),
      })
      .strict(),
    summary: 'Remove the pinned photo from a profile',
    tag: 'Profiles',
  },
  'create-compatibility-question': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    returns: {} as any,
    props: z.object({
      question: z.string().min(1).max(MAX_COMPATIBILITY_QUESTION_LENGTH),
      options: z.record(z.string(), z.number()),
    }),
    summary: 'Create a new compatibility question with options',
    tag: 'Compatibility',
  },
  'set-compatibility-answer': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    returns: {} as Row<'compatibility_answers'>,
    props: z
      .object({
        questionId: z.number(),
        multipleChoice: z.number(),
        prefChoices: z.array(z.number()),
        // 0-3 are the levels of the importance scale; -1 is a skipped prompt. The bound is what keeps
        // community_importance_percent meaningful: it sums these values across members.
        importance: z.number().int().min(-1).max(3),
        explanation: z.string().nullable().optional(),
      })
      .strict(),
    summary: 'Submit or update a compatibility answer',
    tag: 'Compatibility',
  },
  'update-compatibility-question-pin': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z
      .object({
        questionId: z.number(),
        pinned: z.boolean(),
      })
      .strict(),
    returns: {} as {
      status: 'success'
      pinnedQuestionIds: number[]
    },
    summary: 'Pin or unpin a compatibility question for your profile views',
    tag: 'Compatibility',
  },
  'get-pinned-compatibility-questions': {
    method: 'GET',
    authed: true,
    rateLimited: false,
    props: z.object({}).strict(),
    returns: {} as {
      status: 'success'
      pinnedQuestionIds: number[]
    },
    summary: 'Get pinned compatibility question ids for current user',
    tag: 'Compatibility',
  },
  'get-profile-answers': {
    method: 'GET',
    authed: true,
    rateLimit: 'directory',
    rateLimited: true,
    props: z.object({userId: z.string()}).strict(),
    returns: {} as {
      status: 'success'
      answers: Row<'compatibility_answers'>[]
    },
    summary:
      'Get compatibility answers for a profile, as the caller may see them (a members-only, disabled or blocked profile comes back empty)',
    tag: 'Compatibility',
  },
  /**
   * Whether the caller may start a conversation yet, and if not what their own profile is missing.
   * Asked by the message composer the moment it opens; the floor itself is enforced again in
   * `create-private-user-message-channel`. See docs/first-messages.md.
   */
  'get-profile-gate': {
    method: 'GET',
    authed: true,
    rateLimited: true,
    // `recipientId`: the member a first message is being written to, when the composer knows them.
    props: z.object({recipientId: z.string().optional()}).strict(),
    // `aiCheck`, answered with a `recipientId`: whether a first message to that member will be read
    // by the AI model after the fixed rules (the receiver's switch, docs/first-messages.md).
    returns: {} as {issues: ProfileGateIssues | null; aiCheck?: boolean},
    summary: 'What the signed-in member still has to fill in before starting a conversation',
    tag: 'Compatibility',
  },
  'get-compatibility-questions': {
    method: 'GET',
    authed: true,
    rateLimited: false,
    props: z.object({
      locale: z.string().optional(),
      keyword: z.string().optional(),
    }),
    returns: {} as {
      status: 'success'
      questions: QuestionWithStats[]
    },
    summary: 'Retrieve compatibility questions and stats',
    tag: 'Compatibility',
  },
  'get-compatibility-question-degeneracy': {
    method: 'GET',
    authed: true,
    rateLimited: true,
    props: z.object({}).strict(),
    returns: {} as {questions: PromptDegeneracy[]},
    summary:
      'Answer concentration for every compatibility prompt: the share on the most-picked self-answer and on the most-picked accepted set. Admins only.',
    tag: 'Compatibility',
  },
  'delete-compatibility-prompt': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z
      .object({
        questionId: z.number(),
        expectedAnswerCount: z.number().int().nonnegative(),
      })
      .strict(),
    returns: {} as {question: string; removedAnswers: number},
    summary:
      'Delete a compatibility question and every answer to it. Leaves cached pair scores stale on purpose. Follow with recompute-all-compatibility-scores. Admins only.',
    tag: 'Compatibility',
  },
  'recompute-all-compatibility-scores': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z.object({}).strict(),
    returns: {} as RecomputeAllResult,
    summary: 'Rebuild the cached compatibility score of every pair. Admins only.',
    tag: 'Compatibility',
  },
  'get-compatibility-ranking': {
    method: 'GET',
    authed: true,
    rateLimited: true,
    props: z
      .object({
        userId: z.string(),
        limit: z.coerce.number().gt(0).lte(200).optional().default(100),
      })
      .strict(),
    returns: [] as CompatibilityRankingEntry[],
    summary:
      "A member's most compatible people, in the order the Compatible sort uses. Admins only, for checking the algorithm.",
    tag: 'Compatibility',
  },
  'delete-compatibility-answer': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z.object({
      id: z.number(),
    }),
    returns: {} as {
      status: 'success'
    },
    summary: 'Delete a compatibility answer',
    tag: 'Compatibility',
  },
  'like-profile': {
    method: 'POST',
    authed: true,
    rateLimit: 'reach',
    rateLimited: true,
    props: z.object({
      targetUserId: z.string(),
      remove: z.boolean().optional(),
    }),
    returns: {} as {
      status: 'success'
    },
    summary: 'Like or unlike a profile',
    tag: 'Relations',
  },
  'ship-profiles': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z.object({
      targetUserId1: z.string(),
      targetUserId2: z.string(),
      remove: z.boolean().optional(),
    }),
    returns: {} as {
      status: 'success'
    },
    summary: 'Create or remove a ship between two profiles',
    tag: 'Relations',
  },
  'star-profile': {
    method: 'POST',
    authed: true,
    rateLimit: 'reach',
    rateLimited: true,
    props: z.object({
      targetUserId: z.string(),
      remove: z.boolean().optional(),
    }),
    returns: {} as {
      status: 'success'
    },
    summary: 'Star or unstar a profile',
    tag: 'Relations',
  },
  'get-my-stars': {
    method: 'GET',
    authed: true,
    rateLimited: true,
    props: z.object({}).strict(),
    returns: {} as {targetIds: string[]},
    summary: 'Ids of the profiles the caller has starred, newest first',
    tag: 'Relations',
  },
  'hide-profile': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z.object({
      hiddenUserId: z.string(),
    }),
    returns: {} as {
      status: 'success'
    },
    summary: 'Hide a profile for the current user',
    tag: 'Relations',
  },
  'unhide-profile': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z.object({
      hiddenUserId: z.string(),
    }),
    returns: {} as {
      status: 'success'
    },
    summary: 'Unhide a previously hidden profile for the current user',
    tag: 'Relations',
  },
  // `get-likes-and-ships` was removed: it took any `userId` and returned that person's likes given
  // and received to any signed-in member. Nothing calls it; the query behind it still serves the
  // owner's own data export (`getLikesAndShipsMain`).
  'has-free-like': {
    method: 'GET',
    authed: true,
    rateLimited: true,
    props: z.object({}).strict(),
    returns: {} as {
      status: 'success'
      hasFreeLike: boolean
    },
    summary: 'Check whether the user has a free like available',
    tag: 'Profiles',
  },
  'get-hidden-profiles': {
    method: 'GET',
    authed: true,
    rateLimited: true,
    props: z
      .object({
        limit: z.coerce.number().min(1).max(200).optional(),
        offset: z.coerce.number().min(0).optional(),
      })
      .strict(),
    returns: {} as {
      status: 'success'
      hidden: HiddenProfile[]
      count: number
    },
    summary: 'Get the list of profiles the current user has hidden',
    tag: 'Profiles',
  },
  'get-profiles': {
    method: 'GET',
    authed: true,
    rateLimit: 'directory',
    rateLimited: true,
    props: z
      .object({
        limit: z.coerce.number().gt(0).lte(24).optional().default(24),
        after: z.string().optional(),
        // Search and filter parameters
        name: z.string().optional(),
        genders: arraybeSchema.optional(),
        education_levels: arraybeSchema.optional(),
        pref_gender: arraybeSchema.optional(),
        pref_age_min: z.coerce.number().optional(),
        pref_age_max: z.coerce.number().optional(),
        drinks_min: z.coerce.number().optional(),
        drinks_max: z.coerce.number().optional(),
        big5_openness_min: z.coerce.number().optional(),
        big5_openness_max: z.coerce.number().optional(),
        big5_conscientiousness_min: z.coerce.number().optional(),
        big5_conscientiousness_max: z.coerce.number().optional(),
        big5_extraversion_min: z.coerce.number().optional(),
        big5_extraversion_max: z.coerce.number().optional(),
        big5_agreeableness_min: z.coerce.number().optional(),
        big5_agreeableness_max: z.coerce.number().optional(),
        big5_neuroticism_min: z.coerce.number().optional(),
        big5_neuroticism_max: z.coerce.number().optional(),
        religion: arraybeSchema.optional(),
        orientation: arraybeSchema.optional(),
        neurotype: arraybeSchema.optional(),
        pref_relation_styles: arraybeSchema.optional(),
        pref_romantic_styles: arraybeSchema.optional(),
        diet: arraybeSchema.optional(),
        political_beliefs: arraybeSchema.optional(),
        mbti: arraybeSchema.optional(),
        interests: arraybeSchema.optional(),
        causes: arraybeSchema.optional(),
        work: arraybeSchema.optional(),
        relationship_status: arraybeSchema.optional(),
        languages: arraybeSchema.optional(),
        last_active: z.string().optional(),
        // The band of acceptable answers to the profile's "I would like to have kids" question.
        wants_kids_range_min: z.coerce.number().optional(),
        wants_kids_range_max: z.coerce.number().optional(),
        // Also require that the *searcher* passes what each candidate is looking for.
        twoWay: zBoolean.optional(),
        // Minimum stored compatibility with the searcher, in percent.
        compatibility_min: z.coerce.number().min(0).max(100).optional(),
        has_kids: z.coerce.number().optional(),
        is_smoker: zBoolean.optional().optional(),
        // Yes, no, or left out for either (docs/covid-conscious-space.md §5). "No" is whoever did
        // not tick: the profile form has no "no" to give.
        has_disability: zBoolean.optional(),
        has_chronic_illness: zBoolean.optional(),
        covid_conscious: zBoolean.optional(),
        exercise: arraybeSchema.optional(),
        psychedelics: arraybeSchema.optional(),
        cannabis: arraybeSchema.optional(),
        psychedelics_intention: arraybeSchema.optional(),
        cannabis_intention: arraybeSchema.optional(),
        psychedelics_pref: arraybeSchema.optional(),
        cannabis_pref: arraybeSchema.optional(),
        shortBio: zBoolean.optional().optional(),
        hasPhoto: zBoolean.optional().optional(),
        hasVerifiedPhoto: zBoolean.optional(),
        geodbCityIds: arraybeSchema.optional(),
        lat: z.coerce.number().optional(),
        lon: z.coerce.number().optional(),
        radius: z.coerce.number().optional(),
        country: z.string().optional(),
        raised_in_lat: z.coerce.number().optional(),
        raised_in_lon: z.coerce.number().optional(),
        raised_in_radius: z.coerce.number().optional(),
        compatibleWithUserId: z.string().optional(),
        // One space's directory (docs/spaces.md §8). The caller must be in the space.
        space: z.enum(SPACE_SLUGS).optional(),
        verified_only: zBoolean.optional(),
        // Inside the Covid-conscious space: also list who ticked "Open to COVID precautions"
        // outside it (docs/covid-conscious-space.md §5.1).
        include_covid_open: zBoolean.optional(),
        skipId: z.string().optional(),
        locale: z.string().optional(),
        orderBy: z
          .enum(['last_online_time', 'created_time', 'compatibility_score'])
          .optional()
          .default('last_online_time'),
        // `card` trims the response to the fields the profile grid renders, and replaces the
        // rich-text `bio` with a truncated `bio_snippet`. Defaults to `full` so existing API
        // consumers keep getting the complete row.
        projection: z.enum(['card', 'full']).optional().default('card'),

        // --- Deprecated: accepted, never read. ---
        //
        // A browser holds a cached JS bundle for a while after a deploy, and a bookmarked search can
        // be older still, so a retired filter keeps arriving from clients long after the code that
        // sent it is gone. These props are `.strict()`-validated, which means one such key would
        // fail the entire search rather than being ignored — so retired filters are declared here
        // and dropped on the floor instead of being deleted outright. Remove an entry once no old
        // client can still be sending it.
        //
        /** @deprecated superseded by `wants_kids_range_min` / `wants_kids_range_max`. Ignored. */
        wants_kids_strength: z.coerce.number().optional(),
      })
      .strict(),
    returns: {} as {
      status: 'success' | 'fail'
      profiles: Profile[]
      count: number
    },
    summary: 'List profiles with filters, pagination and ordering',
    tag: 'Profiles',
  },
  'get-options': {
    method: 'GET',
    authed: true,
    rateLimited: true,
    returns: {},
    props: z
      .object({
        table: z.enum(OPTION_TABLES),
        locale: z.string().optional(),
      })
      .strict(),
    summary: 'Get profile options like interests',
    tag: 'Utilities',
  },
  'search-options': {
    method: 'GET',
    authed: false,
    rateLimited: true,
    props: z
      .object({
        table: z.enum(OPTION_TABLES),
        /** Absent or empty means "the default view": the most-used options, most-used first. */
        q: z.string().optional(),
        locale: z.string().optional(),
        limit: z.coerce.number().int().min(1).max(100).optional(),
        offset: z.coerce.number().int().min(0).optional(),
        /**
         * Ids to include in the response whatever else matches. The picker passes what is currently
         * ticked, so a selected chip can never vanish just because it is unpopular enough to fall
         * outside the default page — and so a bookmarked search can still render the name of a
         * filter it was saved with.
         */
        ids: arraybeSchema.optional(),
      })
      .strict(),
    returns: {} as {options: OptionSummary[]; total: number},
    // Identical for every reader and only moves when someone edits a profile. `authed: false`
    // because the people page and its filters are browsable logged out, which is exactly why the
    // old client read these straight from PostgREST.
    cache: 'public, max-age=60, stale-while-revalidate=300',
    summary: 'Search profile options (interests, causes, work), most used first',
    tag: 'Utilities',
  },
  'check-option-name': {
    method: 'GET',
    // Authed and rate-limited because a miss can spend an LLM call. Nothing is written either way.
    authed: true,
    rateLimited: true,
    props: z
      .object({
        table: z.enum(OPTION_TABLES),
        name: z.string(),
        locale: z.string().optional(),
        // The member turned third-party AI off: answer from the names that look alike, no model.
        noAi: zBoolean.optional(),
      })
      .strict(),
    returns: {} as {verdict: OptionNameVerdict},
    summary: 'Resolve a typed option name to an existing option, a suggestion, or a new option',
    tag: 'Utilities',
  },
  'get-options-admin': {
    method: 'GET',
    authed: true,
    rateLimited: true,
    props: z
      .object({
        table: z.enum(OPTION_TABLES),
        locale: z.string().optional(),
      })
      .strict(),
    returns: {} as {options: (OptionSummary & {aliases: string[]})[]},
    summary: 'Every option in one table with its usage count and aliases. Admins only.',
    tag: 'Utilities',
  },
  'merge-options': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z
      .object({
        table: z.enum(OPTION_TABLES),
        /** The option that stops existing. Its name is kept as an alias of `intoId`. */
        fromId: z.string(),
        /** The option that survives and inherits the holders. */
        intoId: z.string(),
      })
      .strict(),
    returns: {} as {moved: number; alreadyHad: number; aliases: string[]},
    summary: 'Fold one profile option into another, keeping the old name as an alias. Admins only.',
    tag: 'Utilities',
  },
  'delete-option': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z
      .object({
        table: z.enum(OPTION_TABLES),
        optionId: z.string(),
        /**
         * How many profiles the caller believes hold this. Required, and rejected when it no longer
         * matches: the only safeguard on an irreversible action is that whoever triggered it saw what
         * it costs, and a count from a stale page is precisely the one that understates it.
         */
        expectedUsageCount: z.coerce.number().int().min(0),
      })
      .strict(),
    returns: {} as {name: string; removedFrom: number},
    summary: 'Delete a profile option, removing it from every profile holding it. Admins only.',
    tag: 'Utilities',
  },
  'rename-option': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z
      .object({
        table: z.enum(OPTION_TABLES),
        optionId: z.string(),
        name: z.string(),
      })
      .strict(),
    /** `aliased` is the old name, now redirecting here; null when the change was only a re-spelling. */
    returns: {} as {name: string; aliased: string | null},
    summary: 'Rename a profile option, keeping the old name as an alias. Admins only.',
    tag: 'Utilities',
  },
  'set-option-alias': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z
      .object({
        table: z.enum(OPTION_TABLES),
        optionId: z.string(),
        alias: z.string(),
        /** Removes the alias instead of adding it. */
        remove: z.boolean().optional(),
      })
      .strict(),
    returns: {} as {alias: string},
    summary: 'Add or remove one alias of a profile option. Admins only.',
    tag: 'Utilities',
  },
  'update-options': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    returns: {},
    props: z
      .object({
        table: z.enum(OPTION_TABLES),
        values: arraybeSchema.optional(),
      })
      .strict(),
    summary: 'Update profile options like interests',
    tag: 'Utilities',
  },
  'create-comment': {
    method: 'POST',
    authed: true,
    rateLimit: 'reach',
    rateLimited: true,
    props: z.object({
      userId: z.string(),
      content: contentSchema,
      replyToCommentId: z.string().optional(),
    }),
    returns: {} as any,
    summary: 'Create a comment or reply',
    tag: 'Profiles',
  },
  'hide-comment': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z.object({
      commentId: z.string(),
      hide: z.boolean(),
      // Which table the comment lives in. Defaults to 'profile' so existing callers keep working.
      commentType: z.enum(COMMENT_TYPES).optional(),
    }),
    returns: {} as any,
    summary: 'Hide or unhide a comment',
    tag: 'Profiles',
  },
  'get-profile-comments': {
    method: 'GET',
    authed: false,
    rateLimited: true,
    props: z.object({userId: z.string()}).strict(),
    returns: {} as {comments: ProfileComment[]},
    summary:
      'Visible comments on a profile, as the caller may see them (hidden comments, members-only, disabled or blocked profiles, and blocked authors are left out)',
    tag: 'Profiles',
  },
  'get-channel-memberships': {
    method: 'GET',
    authed: true,
    rateLimited: false,
    props: z.object({
      channelId: z.coerce.number().optional(),
      createdTime: z.string().optional(),
      lastUpdatedTime: z.string().optional(),
      limit: z.coerce.number(),
      // Also list the 1:1 conversations the caller closed (docs/closed-conversations.md). Off by
      // default so a build from before closed conversations keeps the inbox it always had.
      includeClosed: zBoolean.optional(),
    }),
    returns: {
      channels: [] as PrivateMessageChannel[],
      memberIdsByChannelId: {} as {[channelId: string]: string[]},
      leftMemberIdsByChannelId: {} as {[channelId: string]: string[]},
    },
    summary: 'List private message channel memberships',
    tag: 'Messages',
  },
  'get-channel-messages': {
    method: 'GET',
    authed: true,
    rateLimited: false,
    props: z.object({
      channelId: z.coerce.number(),
      limit: z.coerce.number(),
      id: z.coerce.number().optional(),
      beforeId: z.coerce.number().optional(),
    }),
    returns: [] as ChatMessage[],
    summary: 'Retrieve messages for a private channel',
    tag: 'Messages',
  },
  'get-last-messages': {
    method: 'GET',
    authed: true,
    rateLimited: false,
    props: z.object({
      channelIds: z.array(z.coerce.number()).optional(),
    }),
    returns: {} as Record<number, ChatMessage>,
    summary: 'Get last message for each channel',
    tag: 'Messages',
  },
  'get-channel-seen-time': {
    method: 'GET',
    authed: true,
    rateLimited: false,
    props: z.object({
      channelIds: z.array(z.coerce.number()).or(z.coerce.number()).transform(arrify),
    }),
    returns: z.array(
      z.tuple([
        z.number(), // Channel ID
        dateSchema, // This turns the ISO string into a JS Date object
      ]),
    ),
    summary: 'Get last seen times for one or more channels',
    tag: 'Messages',
  },
  'set-channel-seen-time': {
    method: 'POST',
    authed: true,
    rateLimited: false,
    props: z.object({
      channelId: z.coerce.number(),
    }),
    summary: 'Set last seen time for a channel',
    tag: 'Messages',
  },
  'set-channel-typing': {
    method: 'POST',
    authed: true,
    // The composer sends at most one of these every few seconds while someone types, which stays well
    // inside the per-user budget.
    rateLimited: true,
    props: z.object({
      channelId: z.coerce.number(),
    }),
    summary: 'Tell the other members of a channel that you are typing',
    tag: 'Messages',
  },
  'set-last-online-time': {
    method: 'POST',
    authed: true,
    rateLimited: false,
    props: z.object({}),
    summary: 'Update the user last online timestamp',
    tag: 'Users',
  },
  'get-notifications': {
    method: 'GET',
    authed: true,
    rateLimited: false,
    returns: [] as StoredNotification[],
    props: z
      .object({
        after: z.coerce.number().optional(),
        limit: z.coerce.number().gte(0).lte(1000).default(100),
        locale: z.string().optional(),
      })
      .strict(),
    summary: 'Fetch notifications for the authenticated user',
    tag: 'Notifications',
  },
  'create-private-user-message': {
    method: 'POST',
    authed: true,
    rateLimit: 'reach',
    rateLimited: true,
    returns: {} as any,
    props: z.object({
      content: contentSchema,
      channelId: z.number(),
      // "Tell {name} a short "no" is a fine answer" (docs/closed-conversations.md). Stored only with the first
      // message of a 1:1 conversation; a client that does not send it is stored as unknown.
      shortNoWelcome: z.boolean().optional(),
    }),
    summary: 'Send a message in a private channel',
    tag: 'Messages',
  },
  'reply-from-notification': {
    method: 'POST',
    // The Android app answers from a message notification without the member's sign-in, which lives
    // only in the WebView: the reply token from the push stands in for it, and the handler checks it
    // (docs/push-notifications.md, "Replying from the notification").
    authed: false,
    rateLimited: true,
    returns: {} as {success: boolean},
    props: z.object({
      token: z.string().min(1).max(1000),
      // Plain text, as typed in the notification. The stored document is limited by the same
      // MAX_COMMENT_JSON_LENGTH as any message.
      text: z.string().min(1).max(10000),
    }),
    summary: 'Send a reply typed in a message notification, with its reply token',
    tag: 'Messages',
  },
  'decline-first-message': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    returns: {} as {status: 'success'; channelId: number},
    props: z.object({
      channelId: z.number(),
      content: contentSchema,
    }),
    summary:
      'Answer a first message with a short no, and close the 1:1 conversation in the same step',
    tag: 'Messages',
  },
  'reopen-private-user-message-channel': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    returns: {} as {status: 'success'; channelId: number},
    props: z.object({
      channelId: z.number(),
    }),
    summary: 'Reopen a 1:1 conversation you closed',
    tag: 'Messages',
  },
  'create-private-user-message-channel': {
    method: 'POST',
    authed: true,
    rateLimit: 'reach',
    rateLimited: true,
    returns: {} as any,
    props: z.object({
      // Recipients, without the caller; the cap counts the caller too.
      userIds: z
        .array(z.string())
        .min(1)
        .max(MAX_CHANNEL_MEMBERS - 1),
    }),
    summary: 'Create a new private message channel between users',
    tag: 'Messages',
  },
  'update-private-user-message-channel': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    returns: {} as any,
    props: z.object({
      channelId: z.number(),
      notifyAfterTime: z.number(),
    }),
    summary: 'Update settings for a private message channel',
    tag: 'Messages',
  },
  'leave-private-user-message-channel': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    returns: {} as any,
    props: z.object({
      channelId: z.number(),
    }),
    summary:
      'Leave a group conversation, or close a 1:1 conversation (the other member can no longer write to you)',
    tag: 'Messages',
  },
  'edit-message': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    returns: {} as any,
    props: z.object({
      messageId: z.number(),
      content: contentSchema,
    }),
    summary: 'Edit a private message',
    tag: 'Messages',
  },
  'delete-message': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    returns: {} as any,
    props: z.object({
      messageId: z.number(),
    }),
    summary: 'Delete a private message',
    tag: 'Messages',
  },
  'react-to-message': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    returns: {} as any,
    props: z.object({
      messageId: z.number(),
      reaction: z.string(),
      toDelete: z.boolean().optional(),
    }),
    summary: 'Add or remove a reaction to a message',
    tag: 'Messages',
  },
  // 'get-message-reactions': {
  //   method: 'GET',
  //   authed: true,
  //   rateLimited: false,
  //   returns: {} as {
  //     reactions: Record<string, number>
  //   },
  //   props: z.object({
  //     messageId: z.string(),
  //   }),
  //   summary: 'Get reactions for a message',
  //   tag: 'Messages',
  // },
  'create-vote': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    returns: {} as any,
    props: z.object({
      title: z.string().min(1),
      isAnonymous: z.boolean(),
      description: contentSchema,
    }),
    summary: 'Create a new vote/poll',
    tag: 'Votes',
  },
  vote: {
    method: 'POST',
    authed: true,
    rateLimited: true,
    returns: {} as any,
    props: z.object({
      voteId: z.number(),
      priority: z.number(),
      choice: z.enum(['for', 'abstain', 'against']),
    }),
    summary: 'Cast a vote on an existing poll',
    tag: 'Votes',
  },
  'create-vote-comment': {
    method: 'POST',
    authed: true,
    rateLimit: 'reach',
    rateLimited: true,
    returns: {} as any,
    props: z.object({
      voteId: z.number(),
      content: contentSchema,
      replyToCommentId: z.string().optional(),
      stance: z.enum(STANCES).optional(),
    }),
    summary: 'Comment on a proposal',
    tag: 'Votes',
  },
  'update-vote-status': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    returns: {} as {status: string},
    props: z.object({
      voteId: z.number(),
      status: z.enum(VOTE_STATUSES),
    }),
    summary: "Set a proposal's status (admin only)",
    tag: 'Votes',
  },
  'edit-vote-comment': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    returns: {} as any,
    props: z.object({
      commentId: z.string(),
      content: contentSchema,
    }),
    summary: 'Edit your own comment on a proposal',
    tag: 'Votes',
  },
  'edit-vote': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    returns: {} as {status: 'success'},
    props: z.object({
      voteId: z.number(),
      title: z.string().min(1),
      description: contentSchema,
    }),
    summary: 'Edit your own proposal; the earlier versions stay public',
    tag: 'Votes',
  },
  'set-vote-mute': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    returns: {} as {muted: boolean},
    props: z.object({
      voteId: z.number(),
      muted: z.boolean(),
    }),
    summary: 'Mute or unmute notifications for a proposal discussion',
    tag: 'Votes',
  },
  'get-my-vote-choices': {
    method: 'GET',
    authed: true,
    rateLimited: true,
    props: z.object({}).strict(),
    returns: {} as {choices: Record<number, number>},
    summary: "The caller's own ballot on every proposal: 1 for, 0 abstain, -1 against",
    tag: 'Votes',
  },
  'get-my-proposal-ids': {
    method: 'GET',
    authed: true,
    rateLimited: true,
    props: z.object({}).strict(),
    returns: {} as {ids: number[]},
    summary: 'The ids of the proposals the caller authored, anonymous ones included',
    tag: 'Votes',
  },
  'get-vote-mute': {
    method: 'GET',
    authed: true,
    rateLimited: false,
    returns: {} as {muted: boolean},
    props: z.object({
      voteId: z.coerce.number(),
    }),
    summary: 'Whether the current user has muted a proposal discussion',
    tag: 'Votes',
  },
  // The forum (docs/forum.md). Members only, reading included: every entry is authed, and the
  // handlers apply the space wall (a thread of a space category answers 404 to a member outside the
  // space) and the ban (a banned account neither reads nor posts).
  'get-forum-threads': {
    method: 'GET',
    authed: true,
    rateLimited: true,
    props: z
      .object({
        category: z.enum(FORUM_CATEGORIES).optional(),
        // "Load more" asks again with a larger limit, as on /admin/contact.
        limit: z.coerce.number().int().min(1).max(500).optional(),
      })
      .strict(),
    returns: {} as {
      threads: ForumThreadSummary[]
      /** Threads in the reader's categories matching `category`, for "Load more". */
      matching: number
      /** The categories the reader sees: the general ones and those of their spaces. */
      categories: ForumCategory[]
      /** The categories the reader may post in (fewer for a member who chose "only my spaces"). */
      postableCategories: ForumCategory[]
      /**
       * The general categories and those of the reader's own spaces: what "What to post, and where"
       * lists. The same as `categories`, except for an admin, who reads every space's to moderate it.
       */
      memberCategories: ForumCategory[]
    },
    summary: `Forum threads the caller may read, by last activity, ${FORUM_THREADS_PAGE_SIZE} at a time`,
    tag: 'Forum',
  },
  'get-forum-thread': {
    method: 'GET',
    authed: true,
    rateLimited: true,
    props: z.object({id: z.coerce.number().int().positive()}).strict(),
    returns: {} as {
      thread: ForumThread
      /** Oldest first. */
      replies: ForumReply[]
      muted: boolean
      /** Absent when the caller may reply. */
      cannotReplyReason?: ForumCannotReplyReason
    },
    summary: 'One forum thread and its replies; 404 for a thread the caller may not read',
    tag: 'Forum',
  },
  'create-forum-thread': {
    method: 'POST',
    authed: true,
    rateLimit: 'reach',
    rateLimited: true,
    props: z
      .object({
        category: z.enum(FORUM_CATEGORIES),
        title: z.string().trim().min(1).max(MAX_FORUM_TITLE_LENGTH),
        content: contentSchema,
      })
      .strict(),
    returns: {} as {id: number},
    summary: 'Start a forum thread',
    tag: 'Forum',
  },
  'edit-forum-thread': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z
      .object({
        id: z.number().int().positive(),
        title: z.string().trim().min(1).max(MAX_FORUM_TITLE_LENGTH),
        content: contentSchema,
      })
      .strict(),
    returns: {} as {success: true},
    summary: 'Edit your own forum thread; it is then marked as edited',
    tag: 'Forum',
  },
  'delete-forum-thread': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z.object({id: z.number().int().positive()}).strict(),
    returns: {} as {success: true},
    summary: 'Delete your own forum thread, while nobody else has replied to it',
    tag: 'Forum',
  },
  'create-forum-reply': {
    method: 'POST',
    authed: true,
    rateLimit: 'reach',
    rateLimited: true,
    props: z
      .object({
        threadId: z.number().int().positive(),
        content: contentSchema,
      })
      .strict(),
    returns: {} as {id: number},
    summary: 'Reply to a forum thread',
    tag: 'Forum',
  },
  'edit-forum-reply': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z
      .object({
        id: z.number().int().positive(),
        content: contentSchema,
      })
      .strict(),
    returns: {} as {success: true},
    summary: 'Edit your own forum reply; it is then marked as edited',
    tag: 'Forum',
  },
  'delete-forum-reply': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z.object({id: z.number().int().positive()}).strict(),
    returns: {} as {success: true},
    summary: 'Delete your own forum reply',
    tag: 'Forum',
  },
  'set-forum-mute': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z
      .object({
        threadId: z.number().int().positive(),
        muted: z.boolean(),
      })
      .strict(),
    returns: {} as {muted: boolean},
    summary: 'Mute or unmute the notifications of a forum thread',
    tag: 'Forum',
  },
  'report-forum-post': {
    method: 'POST',
    authed: true,
    rateLimit: 'reach',
    rateLimited: true,
    props: z
      .object({
        threadId: z.number().int().positive(),
        // Absent to report the thread itself.
        replyId: z.number().int().positive().optional(),
        description: z.string().trim().max(MAX_FORUM_REPORT_LENGTH).optional(),
      })
      .strict(),
    returns: {} as {success: true},
    summary: 'Report a forum thread or reply to the admins (/admin/reports)',
    tag: 'Forum',
  },
  'moderate-forum-thread': {
    method: 'POST',
    authed: true,
    rateLimited: false,
    props: z
      .object({
        id: z.number().int().positive(),
        hidden: z.boolean().optional(),
        locked: z.boolean().optional(),
        category: z.enum(FORUM_CATEGORIES).optional(),
      })
      .strict(),
    returns: {} as {success: true},
    summary: 'Hide, lock or move a forum thread. Admin only.',
    tag: 'Forum',
  },
  'moderate-forum-reply': {
    method: 'POST',
    authed: true,
    rateLimited: false,
    props: z.object({id: z.number().int().positive(), hidden: z.boolean()}).strict(),
    returns: {} as {success: true},
    summary: 'Hide or restore a forum reply. Admin only.',
    tag: 'Forum',
  },
  /**
   * The countries members live in, as stored on `profiles.country`, most populous first. Backs the
   * country dropdown of the location filter, so the options are exactly the values the `country`
   * filter of `get-profiles` can match — a hardcoded ISO list would offer 200 countries nobody lives
   * in and spell the ones they do live in differently.
   */
  'get-countries': {
    method: 'GET',
    authed: false,
    rateLimited: true,
    props: z.object({}),
    cache: 'public, max-age=300',
    returns: {} as {countries: CountryCount[]},
    summary: 'List the countries members live in',
    tag: 'Search',
  },
  'search-location': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    returns: {} as any,
    props: z.object({
      term: z.string(),
      limit: z.number().optional(),
    }),
    summary: 'Search for a location by text',
    tag: 'Search',
  },
  'search-near-city': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    returns: {} as any,
    props: z.object({
      cityId: z.string(),
      radius: z.number().min(1).max(500),
    }),
    summary: 'Find places near a GeoDB city ID within a radius',
    tag: 'Search',
  },
  contact: {
    method: 'POST',
    authed: false,
    rateLimited: true,
    returns: {} as any,
    props: z.object({
      content: contentSchema,
      // No `userId` prop: the sender is whoever the token says, or nobody. A client-supplied id let
      // a message be signed as any member.
      // All optional, and all self-declared: a visitor's name and email are what they typed, checked
      // by nobody. They say where to send a reply, never who the message is from.
      name: z.string().trim().min(1).max(MAX_CONTACT_NAME_LENGTH).optional(),
      email: z.string().trim().email().max(MAX_CONTACT_EMAIL_LENGTH).optional(),
      subject: z.string().trim().min(1).max(MAX_CONTACT_SUBJECT_LENGTH).optional(),
    }),
    summary: 'Send a contact/support message',
    tag: 'Contact',
  },
  'get-contact-messages': {
    method: 'GET',
    authed: true,
    rateLimited: false,
    props: z
      .object({
        sender: z.enum(CONTACT_SENDER_FILTERS).optional(),
        // Matched against the subject, the message, the typed name and email, and a member's name
        // and username.
        search: z.string().trim().max(200).optional(),
        // "Load more" asks again with a larger limit rather than an offset, so the list never has
        // a gap or a repeat when a message arrives between two pages.
        limit: z.coerce.number().int().min(1).max(1000).optional(),
      })
      .strict(),
    returns: {} as {
      messages: ContactMessage[]
      /** Messages matching `sender` and `search`, for "Load more". */
      matching: number
      /** Every message ever sent, and those of the last 30 days, whatever the filters. */
      total: number
      last30Days: number
    },
    summary: 'Messages sent through the contact form, newest first. Admin only.',
    tag: 'Admin',
  },
  /**
   * Ask the help assistant a question about Compass
   * A language model answers from the public pages (help, FAQ, how it works, about, the legal texts
   * and a few more) and names the pages the answer came from. It reads no account, profile or
   * conversation. Open to visitors. Limited per hour, per account or per IP address, and per day
   * for everyone together: past a limit the answer is a 429. The question and the answer are stored
   * with the account and the IP address (docs/ai-assistant.md).
   *
   * @returns Whether the pages answered, the answer as plain text, and the pages it came from
   */
  'ask-help': {
    method: 'POST',
    authed: false,
    rateLimited: true,
    props: z
      .object({
        question: z
          .string()
          .trim()
          .min(MIN_ASSISTANT_QUESTION_LENGTH)
          .max(MAX_ASSISTANT_QUESTION_LENGTH),
        // Where the box was, for the log.
        page: z.enum(ASSISTANT_BOX_PAGES),
        // The language of the interface. The answer follows the language of the question; this is
        // kept with the question.
        locale: z.string().trim().max(10).optional(),
      })
      .strict(),
    returns: {} as AssistantAnswer,
    summary: 'Ask the help assistant a question about Compass',
    tag: 'Contact',
  },
  'get-assistant-questions': {
    method: 'GET',
    authed: true,
    rateLimited: false,
    props: z
      .object({
        filter: z.enum(ASSISTANT_QUESTION_FILTERS).optional(),
        // Matched against the question, the answer, the IP address, and a member's name and username.
        search: z.string().trim().max(200).optional(),
        // "Load more" asks again with a larger limit, as `get-contact-messages` does.
        limit: z.coerce.number().int().min(1).max(1000).optional(),
      })
      .strict(),
    returns: {} as {
      questions: AssistantQuestion[]
      /** Questions matching `filter` and `search`, for "Load more". */
      matching: number
      /** Every question kept, those of the last 30 days, and those the pages did not answer,
       *  whatever the filters. */
      total: number
      last30Days: number
      unanswered: number
    },
    summary: 'Questions asked to the help assistant, newest first. Admin only.',
    tag: 'Admin',
  },
  'get-place-suggestions': {
    method: 'GET',
    authed: true,
    rateLimited: false,
    props: z
      .object({
        // "Load more" asks again with a larger limit, as on /admin/contact.
        limit: z.coerce.number().int().min(1).max(1000).optional(),
      })
      .strict(),
    returns: {} as {
      suggestions: PlaceSuggestion[]
      /** Every answer, so the page can say how many are not shown yet. */
      total: number
    },
    summary:
      'Where members heard about Compass, and the places they suggest posting it, newest first. Admin only.',
    tag: 'Admin',
  },
  'get-deleted-accounts': {
    method: 'GET',
    authed: true,
    rateLimited: false,
    props: z
      .object({
        // "Load more" asks again with a larger limit, as on /admin/contact.
        limit: z.coerce.number().int().min(1).max(1000).optional(),
      })
      .strict(),
    returns: {} as {
      accounts: DeletedAccount[]
      /** Every deletion recorded, and those of the last 30 days. */
      total: number
      last30Days: number
    },
    summary:
      'Deleted accounts with the reason given in the leaving survey, newest first. Admin only.',
    tag: 'Admin',
  },
  'get-reports': {
    method: 'GET',
    authed: true,
    rateLimited: false,
    props: z
      .object({
        status: z.enum(REPORT_STATUS_FILTERS).optional(),
        // "Load more" asks again with a larger limit, as on /admin/contact.
        limit: z.coerce.number().int().min(1).max(1000).optional(),
      })
      .strict(),
    returns: {} as {
      reports: AdminReport[]
      /** Reports matching `status`, for "Load more". */
      matching: number
      /** Open reports and every report ever made, whatever the filter. */
      open: number
      total: number
    },
    summary: 'Reports, newest first, with who read an attached conversation. Admin only.',
    tag: 'Admin',
  },
  'get-report-conversation': {
    // POST, not GET: every call is logged, so it must never be cached or prefetched.
    method: 'POST',
    authed: true,
    rateLimited: false,
    props: z.object({reportId: z.string().min(1)}).strict(),
    returns: {} as ReportedConversation,
    summary:
      'The conversation attached to an open report, as it stood when reported. Each call is logged. Admin only.',
    tag: 'Admin',
  },
  'resolve-report': {
    method: 'POST',
    authed: true,
    rateLimited: false,
    props: z
      .object({
        reportId: z.string().min(1),
        note: z.string().trim().max(REPORT_RESOLUTION_NOTE_MAX).optional(),
        // Opens a resolved report again, for a contested decision, while its copy is still kept.
        reopen: z.boolean().optional(),
      })
      .strict(),
    returns: {} as {success: true},
    summary: 'Resolve a report, or reopen a resolved one. Admin only.',
    tag: 'Admin',
  },
  'apply-to-position': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z
      .object({
        position: z.enum(OPEN_POSITIONS),
        about: z.string().trim().min(1).max(MAX_APPLICATION_ABOUT_LENGTH),
        plan: z.string().trim().min(1).max(MAX_APPLICATION_PLAN_LENGTH),
        rate: z.string().trim().min(1).max(MAX_APPLICATION_RATE_LENGTH),
        availability: z.string().trim().min(1).max(MAX_APPLICATION_AVAILABILITY_LENGTH),
        // No `userId` prop, for the same reason as `contact`: the applicant is whoever the token says.
      })
      .strict(),
    returns: {} as {application: JobApplication},
    summary: 'Apply to an open position, or replace an application already sent',
    tag: 'Contact',
  },
  'get-my-job-applications': {
    method: 'GET',
    authed: true,
    rateLimited: true,
    props: z.object({}).strict(),
    returns: {} as {applications: JobApplication[]},
    summary: "The caller's own applications to the positions on /careers",
    tag: 'Contact',
  },
  'get-messages-count': {
    method: 'GET',
    authed: false,
    rateLimited: false,
    props: z.object({}),
    returns: {} as {count: number},
    summary: 'Get the total number of messages (public endpoint)',
    tag: 'Messages',
  },
  'get-channels-count': {
    method: 'GET',
    authed: false,
    rateLimited: false,
    props: z.object({}),
    returns: {} as {count: number},
    summary: 'Get the total number of message channels (public endpoint)',
    tag: 'Messages',
  },
  'save-subscription': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    returns: {} as any,
    props: z.object({
      subscription: z.record(z.any()),
    }),
    summary: 'Save a push/browser subscription for the user',
    tag: 'Notifications',
  },
  'save-subscription-mobile': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    returns: {} as any,
    props: z.object({
      token: z.string(),
      // Optional because Android builds already in the wild do not send it; the handler defaults to
      // 'android', which is what those clients are. New clients send it explicitly.
      platform: z.enum(['ios', 'android']).optional(),
      // True from Android builds whose own messaging service draws message notifications, so the
      // server sends them message pushes as data-only FCM messages. Absent (false) from older Android
      // builds and from iOS. See docs/push-notifications.md.
      rendersMessageNotifications: z.boolean().optional(),
    }),
    summary: 'Save a mobile push subscription for the user',
    tag: 'Notifications',
  },
  'delete-subscription': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    returns: {} as {success: boolean},
    props: z.object({
      // The web push endpoint, the native push token, or both — whichever this device holds.
      endpoint: z.string().optional(),
      token: z.string().optional(),
    }),
    summary: "Remove this device's push subscription for the user, on sign-out",
    tag: 'Notifications',
  },
  'create-bookmarked-search': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    returns: {} as Row<'bookmarked_searches'>,
    props: z.object({
      search_filters: z.any().optional(),
      location: z.any().optional(),
      search_name: z.string().nullable().optional(),
    }),
    summary: 'Create a bookmarked search for quick reuse',
    tag: 'Search',
  },
  'update-bookmarked-search': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    returns: {} as Row<'bookmarked_searches'>,
    props: z.object({
      id: z.number(),
      search_filters: z.any().optional(),
      location: z.any().optional(),
    }),
    summary: 'Replace the filters and location of one of your own saved searches, keeping its id',
    tag: 'Search',
  },
  'delete-bookmarked-search': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    returns: {} as any,
    props: z.object({
      id: z.number(),
    }),
    summary: 'Delete a bookmarked search by ID',
    tag: 'Search',
  },
  'get-bookmarked-searches': {
    method: 'GET',
    authed: true,
    rateLimited: true,
    props: z.object({}).strict(),
    returns: {} as {searches: Row<'bookmarked_searches'>[]},
    summary: "The caller's own saved searches, newest first",
    tag: 'Search',
  },
  'cancel-event': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    returns: {} as {success: boolean},
    props: z.object({
      eventId: z.string(),
    }),
    summary: 'Cancel an event (creator only)',
    tag: 'Events',
  },
  'rsvp-event': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    returns: {} as {success: boolean},
    props: z.object({
      eventId: z.string(),
      status: z.enum(['going', 'maybe', 'not_going']),
    }),
    summary: 'RSVP to an event',
    tag: 'Events',
  },
  'cancel-rsvp': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    returns: {} as {success: boolean},
    props: z.object({
      eventId: z.string(),
    }),
    summary: 'Cancel RSVP to an event',
    tag: 'Events',
  },
  'create-event': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    returns: {} as any,
    props: z.object({
      title: z.string().min(1).max(200),
      description: z.string().max(2000).optional(),
      locationType: z.enum(['in_person', 'online']),
      locationAddress: z.string().max(500).optional(),
      locationUrl: httpUrl.max(500).optional(),
      eventStartTime: z.string().datetime(),
      eventEndTime: z.string().datetime().optional(),
      maxParticipants: z.number().int().min(1).optional(),
    }),
    summary: 'Create a new event',
    tag: 'Events',
  },
  'get-events': {
    method: 'GET',
    authed: false,
    rateLimited: false,
    returns: {} as {
      upcoming: any[]
      past: any[]
    },
    props: z.object({}),
    summary:
      'Get all public events split into upcoming and past. Attendee ids only for a signed-in caller, minus blocks; visitors get counts.',
    tag: 'Events',
  },
  'update-event': {
    method: 'POST',
    authed: true,
    rateLimited: false,
    returns: {} as {success: boolean},
    props: z
      .object({
        eventId: z.string(),
        title: z.string().min(1).max(200),
        description: z.string().max(2000).optional(),
        locationType: z.enum(['in_person', 'online']),
        locationAddress: z.string().max(500).optional(),
        locationUrl: httpUrl.max(500).optional(),
        eventStartTime: z.string(),
        eventEndTime: z.string().optional(),
        maxParticipants: z.number().min(1).max(1000).optional(),
      })
      .strict(),
    summary: 'Update an existing event',
    tag: 'Events',
  },
  'validate-username': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    returns: {} as {
      valid: boolean
      message?: string | undefined
      suggestedUsername?: string | undefined
    },
    props: z
      .object({
        username: z.string().min(1),
      })
      .strict(),
    summary: 'Validate if a username is available',
    tag: 'Users',
  },
  'llm-extract-profile': {
    method: 'POST',
    authed: true,
    rateLimit: 'read',
    rateLimited: true,
    props: z
      .object({
        // The prompt is cut at 105,000 characters anyway (MAX_CONTEXT_LENGTH in
        // llm-extract-profile.ts), so a longer text is refused here and not read, hashed and cut.
        content: z.string().min(1).max(100_000).optional(),
        url: z.string().url().optional(),
        locale: z.string().optional(),
        // Where `content` came from. 'voice' means it is a speech transcript, so the LLM has to be
        // told to read past filler words and to write the bio itself rather than us storing the
        // transcript verbatim.
        source: z.enum(['text', 'url', 'voice']).optional(),
        // The username the images found in an imported page get filed under. Needed because signup
        // autofills before the user row exists; the server prefers the stored username whenever
        // there is one, and ignores this if it belongs to somebody else.
        username: z.string().optional(),
      })
      .strict(),
    returns: {} as {
      profile: Partial<ProfileWithoutUser>
      status: string
      // Set on `status: 'error'` when the failure has something useful to tell the user — the
      // extraction runs after this endpoint has already answered `pending`, so an error raised
      // there has no response left to be thrown on. Absent means "no specific reason to give".
      error?: string
    },
    summary: 'Extract profile information from text using LLM',
    tag: 'Profiles',
  },
  'transcribe-audio': {
    method: 'POST',
    authed: true,
    rateLimit: 'paid',
    rateLimited: true,
    // Audio arrives base64-encoded in the JSON body, which is far bigger than the default 1mb.
    bodyLimit: '20mb',
    props: z
      .object({
        // Base64-encoded audio (no data: URI prefix).
        audio: z.string().min(1),
        // Recording container/codec as reported by MediaRecorder, e.g. 'audio/webm;codecs=opus'.
        mimeType: z.string().min(1),
        locale: z.string().optional(),
      })
      .strict(),
    returns: {} as {
      transcript: string
    },
    summary: 'Transcribe a voice recording to text',
    tag: 'Profiles',
  },
  'get-user-journeys': {
    method: 'GET',
    authed: true,
    rateLimited: false,
    props: z.object({
      hoursFromNow: z.string(),
    }),
    returns: {} as {
      users: User[]
      events: Row<'user_events'>[]
    },
    summary: 'Get user journeys (events) for users created within the last N hours. Admin only.',
    tag: 'Admin',
  },
  'get-outreach-queue': {
    method: 'GET',
    authed: true,
    rateLimited: false,
    props: z
      .object({
        // Members with an existing thread are always returned in full. This caps only the
        // never-contacted bucket, which would otherwise be the entire member list on every load.
        newMemberLimit: z.coerce.number().min(1).max(100).optional(),
        // Skip the first few days after signup so a member has had time to fill their profile in
        // before being judged on how complete it is.
        minSignupDays: z.coerce.number().min(0).max(30).optional(),
      })
      .strict(),
    returns: {} as {rows: OutreachRow[]},
    summary: 'Get the member outreach queue. Admin only.',
    tag: 'Admin',
  },
  'get-outreach-stats': {
    method: 'GET',
    authed: true,
    rateLimited: false,
    // Deliberately unparameterised: the queue's `newMemberLimit` decides how much of the directory is
    // worth paging through today, and letting it move these numbers would make a page-size control
    // look like a change in how outreach is going.
    props: z.object({}).strict(),
    returns: {} as OutreachStats,
    summary: 'Measured outcome rates per outreach stage and per automated send. Admin only.',
    tag: 'Admin',
  },
  'get-member-value-ranking': {
    method: 'GET',
    authed: true,
    rateLimited: false,
    props: z.object({}).strict(),
    returns: {} as MemberValueRanking,
    summary:
      'Every member with the measured behaviours behind their "value for Compass" score. Admin only.',
    tag: 'Admin',
  },
  'get-my-referrals': {
    method: 'GET',
    authed: true,
    rateLimited: false,
    props: z.object({}).strict(),
    returns: {} as {
      count: number
      members: {
        id: string
        name: string
        username: string
        avatarUrl: string | null
        joinedTime: string
      }[]
    },
    summary: 'The members who joined from your referral link.',
    tag: 'Users',
  },
  'get-my-referral-count': {
    method: 'GET',
    authed: true,
    rateLimited: false,
    props: z.object({}).strict(),
    returns: {} as ReferralCount,
    // Private and short. The sidebar badge asks for this on every page, and the in-memory cache only
    // stops the *flicker* — it still re-fetches on each navigation. Sixty seconds of browser cache
    // makes moving around the site cost nothing, and is short enough that a count which changed
    // while you were reading catches up on its own.
    cache: 'private, max-age=60',
    summary: 'How many people are on Compass because of you.',
    tag: 'Users',
  },
  'get-referral-tree': {
    method: 'GET',
    authed: true,
    rateLimited: false,
    props: z.object({}).strict(),
    returns: {} as ReferralTree,
    summary: 'Everyone who is on Compass because of you, recursively.',
    tag: 'Users',
  },
  'get-referral-leaderboard': {
    method: 'GET',
    // Public. A signed-in caller still sends their token (`typedAPICall` attaches it whatever the
    // endpoint's `authed` says), which is what fills in the `you` row — so signing in adds to the
    // response rather than unlocking it.
    //
    // What being public does *not* do is widen who may see a members-only profile. `visibility`
    // defaults to 'member', so most rows on this board belong to gated profiles; an anonymous caller
    // gets them under the same rule the rest of the site applies — name and username, no photo (see
    // `redactMemberOnlyUser`). The handler enforces that, not the page.
    authed: false,
    rateLimited: true,
    props: z
      .object({
        limit: z.coerce.number().min(1).max(REFERRAL_LEADERBOARD_LIMIT).optional(),
      })
      .strict(),
    returns: {} as ReferralLeaderboard,
    // `private` despite being a public endpoint, and that is not a contradiction: the response varies
    // by caller — the `you` row, and whether avatars are redacted — so a shared cache holding one
    // copy would serve someone else's place on the board, or hand an anonymous visitor the photos.
    // Two minutes: long enough that opening the page from three places in a session costs one query,
    // short enough that a member who just brought someone sees it move.
    cache: 'private, max-age=120',
    summary: 'The members who have personally invited the most people, and where you rank.',
    tag: 'Users',
  },
  'update-outreach-contact': {
    method: 'POST',
    authed: true,
    rateLimited: false,
    props: z
      .object({
        userId: z.string(),
        stage: z.enum(OUTREACH_STAGES).nullable().optional(),
        nextAction: z.string().max(MAX_NEXT_ACTION_LENGTH).nullable().optional(),
      })
      .strict(),
    summary: 'Set the outreach stage or next action for a member. Admin only.',
    tag: 'Admin',
  },
  'get-search-alert': {
    method: 'GET',
    authed: true,
    rateLimited: true,
    props: z.object({id: z.coerce.number()}).strict(),
    returns: {} as {
      profiles: Profile[]
      /** The saved searches that matched, for naming what this alert was. Deleted ones are dropped. */
      searches: {id: number; name: string | null; filters: any; location: any}[]
      createdTime: number
      /** Members the alert named who are no longer visible — deleted, disabled or banned since. */
      goneCount: number
    },
    summary: 'The people one saved-search alert was about. Owner only.',
    tag: 'Search',
  },
  'create-outreach-search': {
    method: 'POST',
    authed: true,
    rateLimited: false,
    props: z.object({userId: z.string()}).strict(),
    returns: {} as {searchId: number},
    summary:
      'Save a search on a member’s behalf, built from the preferences already on their profile. Admin only.',
    tag: 'Admin',
  },
  'get-profile-feed': {
    method: 'GET',
    authed: false,
    rateLimit: 'directory',
    rateLimited: true,
    props: z
      .object({
        // Country *name* as stored on `profiles.country` ("Italy"), matched case-insensitively — there
        // is no country-code column. Per-country feeds matter more than one global one here: the
        // bottleneck is local density, and a scattered worldwide firehose reads as growth while every
        // city stays as empty as it was.
        country: z.string().min(1).optional(),
        limit: z.coerce.number().int().min(1).max(MAX_FEED_LIMIT).optional(),
      })
      .strict(),
    returns: {} as {items: FeedItem[]},
    // Rendered into RSS by web's /feed.xml, which no one polls more than a few times an hour.
    cache: 'public, max-age=600, stale-while-revalidate=3600',
    summary:
      'Newest profiles with something public to show, projected down to the fields each member shows to everyone (never photos).',
    tag: 'Profiles',
  },
  'get-testimonials': {
    method: 'GET',
    authed: false,
    rateLimited: true,
    props: z
      .object({
        // Only the ones with an excerpt cut for the home page, for its last block.
        placement: z.enum(['home']).optional(),
        // The ones a moderator has set to this space first, then the others, for the last block of
        // its home page: it quotes the first.
        space: z.enum(SPACE_SLUGS).optional(),
      })
      .strict(),
    returns: {} as {testimonials: PublicTestimonial[]},
    // The wall is the same for everyone and changes only when a moderator acts, so it is worth a real
    // cache. The cost is that a freshly approved testimonial can take a minute to appear publicly.
    cache: 'public, max-age=60, stale-while-revalidate=300',
    summary: 'Get every approved testimonial, most featured first.',
    tag: 'Testimonials',
  },
  'get-testimonials-mod': {
    method: 'GET',
    authed: true,
    rateLimited: false,
    props: z
      .object({
        // Omitted means every status, which is what the moderation queue wants.
        status: z.enum(TESTIMONIAL_STATUSES).optional(),
      })
      .strict(),
    returns: {} as {testimonials: ModTestimonial[]},
    // Deliberately a separate endpoint from `get-testimonials` rather than a flag on it: that one is
    // CDN-cached under a public key, and a moderator's response landing in that cache would serve
    // unpublished testimonials to everyone.
    summary: 'Get testimonials in any state, with moderation fields. Mods and admins only.',
    tag: 'Testimonials',
  },
  'create-testimonial': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z
      .object({
        body: z.string().trim().min(MIN_TESTIMONIAL_BODY_LENGTH).max(MAX_TESTIMONIAL_BODY_LENGTH),
        headline: z.string().trim().max(MAX_TESTIMONIAL_HEADLINE_LENGTH).nullable().optional(),
        rating: z.number().int().min(1).max(5).nullable().optional(),
        /** False publishes the words without the name. */
        showAuthor: zBoolean.optional(),
      })
      .strict(),
    returns: {} as {status: 'pending'},
    summary: 'Submit a testimonial for moderation.',
    tag: 'Testimonials',
  },
  'create-place-suggestion': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z
      .object({
        // A name or a link: "r/vegan", "the EA Forum", "https://…".
        place: z.string().trim().min(1).max(MAX_PLACE_LENGTH),
        note: z.string().trim().max(MAX_PLACE_NOTE_LENGTH).optional(),
      })
      .strict(),
    returns: {} as {success: true},
    summary:
      'Suggest a place online where Compass would fit (a group, forum, newsletter or server). Read by admins only.',
    tag: 'Contact',
  },
  'update-testimonial-status': {
    method: 'POST',
    authed: true,
    rateLimited: false,
    props: z
      .object({
        id: z.number().int(),
        status: z.enum(TESTIMONIAL_STATUSES).optional(),
        // Higher floats to the top of the wall; null returns it to plain reverse-chronological order.
        featuredRank: z.number().int().min(0).max(1000).nullable().optional(),
        moderatorNote: z.string().max(MAX_MODERATOR_NOTE_LENGTH).nullable().optional(),
        // The cut shown on the home page; null takes the testimonial off it. Checked against the
        // body by the handler: only the member's own words, in their order.
        homeExcerpt: z.string().max(MAX_TESTIMONIAL_EXCERPT_LENGTH).nullable().optional(),
        // The space whose home page shows the excerpt too; null for none.
        homeSpace: z.enum(SPACE_SLUGS).nullable().optional(),
      })
      .strict(),
    summary:
      'Approve, reject, hide or feature a testimonial, or set its home page excerpt and the space whose page shows it. Mods and admins only.',
    tag: 'Testimonials',
  },
  'get-spotlights': {
    method: 'GET',
    authed: false,
    rateLimited: true,
    props: z
      .object({
        limit: z.coerce.number().int().min(1).max(HOME_SPOTLIGHT_LIMIT).optional(),
        // Only members of this space, for its landing page (docs/spaces.md §9).
        space: z.enum(SPACE_SLUGS).optional(),
      })
      .strict(),
    returns: {} as {spotlights: PublicSpotlight[]},
    // Same shape of cache as the testimonials wall: identical for everyone, changes only when an admin
    // acts. Kept short because withdrawing consent has to take effect quickly — a member who unticks
    // the box should not stay on the front page for an hour.
    cache: 'public, max-age=60, stale-while-revalidate=300',
    summary: 'Get the live member spotlights for the home page, most featured first.',
    tag: 'Spotlights',
  },
  'get-spotlights-admin': {
    method: 'GET',
    authed: true,
    rateLimited: false,
    props: z.object({}).strict(),
    returns: {} as {spotlights: AdminSpotlight[]; candidates: SpotlightCandidate[]},
    // Separate endpoint rather than a flag on `get-spotlights`, for the same reason the testimonials
    // pair is split: that one is CDN-cached under a public key, and an admin response landing in it
    // would serve drafts — and the candidate list, which is a roster of consenting members — to
    // everyone.
    summary: 'Every spotlight in any state, plus consenting members without one. Admins only.',
    tag: 'Spotlights',
  },
  'create-spotlight': {
    method: 'POST',
    authed: true,
    rateLimited: false,
    props: z
      .object({
        userId: z.string(),
        // The editorial fields. Everything else on the card (name, age, city, photo, headline) is
        // snapshotted from the live profile by the handler and is not client-supplied — an admin
        // typing a member's details by hand is how a spotlight ends up saying something the profile
        // never said.
        quote: z.string().trim().min(MIN_SPOTLIGHT_QUOTE_LENGTH).max(MAX_SPOTLIGHT_QUOTE_LENGTH),
        quoteContext: z
          .string()
          .trim()
          .max(MAX_SPOTLIGHT_QUOTE_CONTEXT_LENGTH)
          .nullable()
          .optional(),
        tags: z
          .array(z.string().trim().min(1).max(MAX_SPOTLIGHT_TAG_LENGTH))
          .max(MAX_SPOTLIGHT_TAGS)
          .optional(),
        adminNote: z.string().max(MAX_SPOTLIGHT_ADMIN_NOTE_LENGTH).nullable().optional(),
      })
      .strict(),
    returns: {} as {spotlight: AdminSpotlight},
    summary: 'Snapshot a consenting member’s profile into a draft spotlight. Admins only.',
    tag: 'Spotlights',
  },
  'update-spotlight': {
    method: 'POST',
    authed: true,
    rateLimited: false,
    props: z
      .object({
        id: z.number().int(),
        status: z.enum(SPOTLIGHT_STATUSES).optional(),
        // Higher floats to the front of the rail; null returns it to newest-first.
        featuredRank: z.number().int().min(0).max(1000).nullable().optional(),
        quote: z
          .string()
          .trim()
          .min(MIN_SPOTLIGHT_QUOTE_LENGTH)
          .max(MAX_SPOTLIGHT_QUOTE_LENGTH)
          .optional(),
        quoteContext: z
          .string()
          .trim()
          .max(MAX_SPOTLIGHT_QUOTE_CONTEXT_LENGTH)
          .nullable()
          .optional(),
        headline: z.string().trim().max(MAX_SPOTLIGHT_HEADLINE_LENGTH).nullable().optional(),
        tags: z
          .array(z.string().trim().min(1).max(MAX_SPOTLIGHT_TAG_LENGTH))
          .max(MAX_SPOTLIGHT_TAGS)
          .optional(),
        adminNote: z.string().max(MAX_SPOTLIGHT_ADMIN_NOTE_LENGTH).nullable().optional(),
        /**
         * Re-read name, age, city, country, photo and headline from the live profile and re-stamp
         * `captured_time`. The escape hatch for "they changed their photo and asked us to update it" —
         * explicit, admin-triggered, and never automatic, which is the entire point of the table.
         */
        refreshSnapshot: zBoolean.optional(),
      })
      .strict(),
    returns: {} as {spotlight: AdminSpotlight},
    summary: 'Edit, re-snapshot, publish or take down a spotlight. Admins only.',
    tag: 'Spotlights',
  },
  'get-donor-badge': {
    method: 'GET',
    authed: false,
    rateLimited: true,
    props: z.object({userId: z.string()}).strict(),
    returns: {} as DonorBadge,
    // Its own request rather than a field on the profile: a profile reaches the page by three roads
    // (static props, `get-profile`, and a direct PostgREST read for signed-out visitors), and a
    // derived field would have to be threaded through each. One number, CDN-cached per member for
    // the same window as the public spotlights; a member who opts out is off within minutes.
    cache: 'public, max-age=300, stale-while-revalidate=600',
    summary:
      'The past-year donation total shown as a supporter badge on a profile. Zero if hidden.',
    tag: 'Donations',
  },
  'get-financials': {
    method: 'GET',
    authed: false,
    rateLimited: true,
    props: z.object({}).strict(),
    returns: {} as PublicFinancials,
    // Everything the money pages draw (`/financials`, `/donate`, About), in one request: the
    // totals, every expense, every gift without names, and the supporters. Fetched in the browser
    // (the pages are static, and so are the apps), identical for every visitor, so the CDN holds
    // it. The same window as `get-donor-badge`: one switch takes a member off the badge and off the
    // list, and off both within minutes.
    cache: 'public, max-age=300, stale-while-revalidate=600',
    summary:
      'The public accounts: totals, every expense, every gift without names, and the members who gave and did not hide it.',
    tag: 'Donations',
  },
  'get-donations-admin': {
    method: 'GET',
    authed: true,
    rateLimited: false,
    props: z.object({}).strict(),
    returns: {} as {donations: AdminDonation[]},
    summary: 'Every recorded donation, newest first, with the donor. Admins only.',
    tag: 'Donations',
  },
  'create-donation': {
    method: 'POST',
    authed: true,
    rateLimited: false,
    props: z
      .object({
        // Null or absent: a gift made without an account. It counts in the accounts and is on no
        // profile and no list.
        userId: z.string().nullable().optional(),
        // Dollars on the wire because that is what the admin typed; cents in the table.
        amountUsd: z.number().positive().max(MAX_DONATION_USD),
        // What the payment provider kept. Never more than the amount (checked in the handler and
        // by the table).
        feeUsd: z.number().min(0).max(MAX_DONATION_USD).optional(),
        provider: z.enum(DONATION_PROVIDERS).nullable().optional(),
        donatedAt: z.coerce.date().optional(),
        note: z.string().trim().max(MAX_DONATION_NOTE_LENGTH).nullable().optional(),
      })
      .strict(),
    returns: {} as {donation: AdminDonation},
    summary:
      'Record a donation by hand, from a member or from someone without an account. Admins only.',
    tag: 'Donations',
  },
  'update-donation': {
    method: 'POST',
    authed: true,
    rateLimited: false,
    props: z
      .object({
        id: z.number().int(),
        // A member to attach a guest gift to an account later, or null to detach it.
        userId: z.string().nullable().optional(),
        feeUsd: z.number().min(0).max(MAX_DONATION_USD).optional(),
        provider: z.enum(DONATION_PROVIDERS).nullable().optional(),
      })
      .strict(),
    returns: {} as {donation: AdminDonation},
    summary: 'Change the member, provider or fee of a recorded donation. Admins only.',
    tag: 'Donations',
  },
  'get-expenses-admin': {
    method: 'GET',
    authed: true,
    rateLimited: false,
    props: z.object({}).strict(),
    returns: {} as {expenses: AdminExpense[]},
    summary: 'Every recorded expense, newest first. Admins only.',
    tag: 'Donations',
  },
  'create-expense': {
    method: 'POST',
    authed: true,
    rateLimited: false,
    props: z
      .object({
        label: z.string().trim().min(1).max(MAX_EXPENSE_LABEL_LENGTH),
        category: z.enum(EXPENSE_CATEGORIES),
        // The amount as on the receipt, in `currency`. One of `amount` and `amountUsd`, not both.
        amount: z.number().positive().max(MAX_EXPENSE_USD).optional(),
        // The amount's only name until euros were accepted (API 1.103.0), still taken from a tab on
        // the previous release: the same as `amount` with `currency` 'USD'.
        amountUsd: z.number().positive().max(MAX_EXPENSE_USD).optional(),
        // A bill in euros is converted to dollars by the API at the latest ECB reference rate; the
        // accounts are in dollars.
        currency: z.enum(EXPENSE_CURRENCIES).default('USD'),
        // A calendar day, `YYYY-MM-DD`, as on the receipt.
        spentOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        note: z.string().trim().max(MAX_EXPENSE_NOTE_LENGTH).nullable().optional(),
      })
      .strict(),
    returns: {} as {expense: AdminExpense},
    summary:
      'Record an expense by hand, for the public accounts, in US dollars or in euros (converted at the latest ECB rate). Admins only.',
    tag: 'Donations',
  },
  'delete-expense': {
    method: 'POST',
    authed: true,
    rateLimited: false,
    props: z.object({id: z.number().int()}).strict(),
    returns: {} as {success: true},
    summary: 'Remove an expense entered by mistake. Admins only.',
    tag: 'Donations',
  },
  'delete-donation': {
    method: 'POST',
    authed: true,
    rateLimited: false,
    props: z.object({id: z.number().int()}).strict(),
    returns: {} as {success: true},
    summary: 'Remove a donation entered by mistake. Admins only.',
    tag: 'Donations',
  },
  'get-blog-posts': {
    method: 'GET',
    authed: false,
    rateLimited: true,
    props: z
      .object({
        limit: z.coerce.number().int().min(1).max(BLOG_POSTS_PER_PAGE).optional(),
        offset: z.coerce.number().int().min(0).optional(),
      })
      .strict(),
    returns: {} as {posts: BlogPostSummary[]},
    // The list is identical for everyone and changes only when an admin publishes, so it caches like
    // the testimonials wall. Longer than that one, though: nothing here is consent-gated, so there is
    // no revocation that has to take effect within the minute.
    cache: 'public, max-age=300, stale-while-revalidate=3600',
    summary: 'The published blog posts, newest first. Bodies are not included.',
    tag: 'Blog',
  },
  'get-blog-post': {
    method: 'GET',
    authed: false,
    rateLimited: true,
    props: z
      .object({
        slug: z.string().max(MAX_BLOG_SLUG_LENGTH),
      })
      .strict(),
    returns: {} as {post: BlogPost | null},
    // `null` rather than a 404 for a slug that does not exist, so that the page can render its own
    // not-found state and Next can still statically generate the route.
    cache: 'public, max-age=300, stale-while-revalidate=3600',
    summary: 'One published blog post by slug, body included. Null if there is no such post.',
    tag: 'Blog',
  },
  'get-blog-posts-admin': {
    method: 'GET',
    authed: true,
    rateLimited: false,
    props: z.object({}).strict(),
    returns: {} as {posts: AdminBlogPost[]},
    // Separate endpoint rather than a flag on `get-blog-posts`, for the same reason the testimonials
    // and spotlights pairs are split: that one is CDN-cached under a public key, and an admin
    // response landing in it would serve every unpublished draft to everyone.
    summary: 'Every blog post in any state, bodies included. Admins only.',
    tag: 'Blog',
  },
  'create-blog-post': {
    method: 'POST',
    authed: true,
    rateLimited: false,
    props: z
      .object({
        // Validated against the same regex as the CHECK constraint on the column. Refused rather
        // than silently slugified: this is the post's permanent URL, and quietly rewriting what an
        // admin typed is how you end up with a link in a notification that goes nowhere.
        slug: z
          .string()
          .trim()
          .min(MIN_BLOG_SLUG_LENGTH)
          .max(MAX_BLOG_SLUG_LENGTH)
          .regex(BLOG_SLUG_REGEX, 'Lowercase letters, digits and single dashes only'),
        title: z.string().trim().min(MIN_BLOG_TITLE_LENGTH).max(MAX_BLOG_TITLE_LENGTH),
        excerpt: z.string().trim().max(MAX_BLOG_EXCERPT_LENGTH).nullable().optional(),
        content: contentSchema.optional(),
        coverImageUrl: z.string().url().nullable().optional(),
      })
      .strict(),
    returns: {} as {post: AdminBlogPost},
    summary: 'Create a blog post as a draft. Admins only.',
    tag: 'Blog',
  },
  'update-blog-post': {
    method: 'POST',
    authed: true,
    rateLimited: false,
    props: z
      .object({
        id: z.number().int(),
        // Every field independently optional, the same contract as `update-spotlight`: the publish
        // button sends only a status, the editor sends only the body. `undefined` leaves a column
        // alone and `null` clears it.
        slug: z
          .string()
          .trim()
          .min(MIN_BLOG_SLUG_LENGTH)
          .max(MAX_BLOG_SLUG_LENGTH)
          .regex(BLOG_SLUG_REGEX, 'Lowercase letters, digits and single dashes only')
          .optional(),
        title: z.string().trim().min(MIN_BLOG_TITLE_LENGTH).max(MAX_BLOG_TITLE_LENGTH).optional(),
        excerpt: z.string().trim().max(MAX_BLOG_EXCERPT_LENGTH).nullable().optional(),
        content: contentSchema.optional(),
        coverImageUrl: z.string().url().nullable().optional(),
        status: z.enum(BLOG_POST_STATUSES).optional(),
        /**
         * The body of the in-app notification sent to every member. The title is the post's own
         * title, so only the message is typed here.
         *
         * Sending is gated on three things at once in the handler: this being present, the post
         * ending the update `published`, and no broadcast having gone out before. Passing it is
         * therefore a request, not a command — the point being that "publish" and "tell 1,200
         * people" are one action from the admin's side and must never be two by accident.
         */
        notificationText: z.string().trim().min(1).max(MAX_BLOG_NOTIFICATION_LENGTH).optional(),
      })
      .strict(),
    returns: {} as {post: AdminBlogPost; notifiedCount: number},
    summary: 'Edit, publish, notify about, or take down a blog post. Admins only.',
    tag: 'Blog',
  },
  'request-review-prompt': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z
      .object({
        /** Where the app is, not what it thinks it has earned — the server decides that. */
        moment: z.enum(REVIEW_MOMENTS),
        platform: z.enum(['ios', 'android']),
      })
      .strict(),
    // A POST that reads, because it also writes: saying yes and recording the attempt have to be the
    // same act. The store API tells us nothing afterwards, so an attempt recorded any later than this
    // is an attempt that can be lost, and two moments a second apart would both be told yes.
    returns: {} as {trigger: ReviewTrigger | null},
    summary: 'Decide whether to show the native store review card now, recording the ask if so.',
    tag: 'Reviews',
  },
  'request-share-prompt': {
    method: 'POST',
    authed: true,
    rateLimited: true,
    props: z
      .object({
        /** Where the app is, not what it thinks it has earned — the server decides that. */
        moment: z.enum(SHARE_MOMENTS),
        platform: z.enum(SHARE_PLATFORMS),
      })
      .strict(),
    // Read and write in one call, like `request-review-prompt`: a yes is recorded as it is given, so
    // two moments a second apart can't both be told yes.
    returns: {} as {trigger: ShareTrigger | null},
    summary: 'Decide whether to show the share-or-donate video now, recording the ask if so.',
    tag: 'Reviews',
  },
} as const)

export type APIPath = keyof typeof API
export type APISchema<N extends APIPath> = (typeof API)[N]

export type APIParams<N extends APIPath> = z.input<APISchema<N>['props']>
export type ValidatedAPIParams<N extends APIPath> = z.output<APISchema<N>['props']>

/**
 * A helper to extract either the Input (backend) or Output (frontend)
 * while preserving the fallback logic for non-zod types.
 */
type ExtractAPIResult<N extends APIPath, TMode extends 'input' | 'output'> =
  APISchema<N> extends {returns: z.ZodTypeAny}
    ? TMode extends 'input'
      ? z.input<APISchema<N>['returns']>
      : z.output<APISchema<N>['returns']>
    : APISchema<N> extends {returns: infer R}
      ? R
      : void

// 1. Frontend: The "Output" (Dates)
export type APIResponse<N extends APIPath> = ExtractAPIResult<N, 'output'>

// 2. Backend: The "Input" (Strings/Dates)
export type APIBackendReturn<N extends APIPath> = ExtractAPIResult<N, 'input'>

// 3. Keep your wrapper using the Backend Return type
export type APIResponseOptionalContinue<N extends APIPath> =
  | {continue: () => Promise<void>; result: APIBackendReturn<N>}
  | APIBackendReturn<N>
