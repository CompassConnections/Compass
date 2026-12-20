/**
 * Photo verification (docs/photo-verification.md): a member proves with a live selfie, checked by
 * a provider, that the photos of their profile are of them.
 *
 * The selfie is matched with the main photo. A photo made the main one later is matched with a
 * photo that is already verified, when the profile is saved, so reordering does not ask for a
 * second selfie. The photos behind the main one are not compared (each comparison is billed). What
 * is recorded is per photo (`profiles.verified_photo_urls`), and the
 * profile carries the mark while its main photo is one of them (`profiles.main_photo_verified_at`).
 *
 * The mark says that and nothing else: not the name, the age or anything the member wrote.
 */

/** The company that runs the check, as the consent sentence and /privacy name it. */
export const PHOTO_VERIFICATION_PROVIDER_NAME = 'Didit'

/** Where a member verifies, and where the provider sends them back. */
export const PHOTO_VERIFICATION_PATH = '/verify-photo'

/**
 * On the refusal of a first message to a member who takes them only from members whose main photo
 * is verified, so the composer can show the way to verify in the editor's place.
 */
export const VERIFIED_PHOTO_SENDERS_ONLY_CODE = 'VERIFIED_PHOTO_SENDERS_ONLY'

/**
 * Selfie checks a member can start in 24 hours. A genuine member needs one or two; the cap keeps a
 * script from spending the provider's monthly allowance.
 */
export const MAX_PHOTO_VERIFICATION_ATTEMPTS_PER_DAY = 3

export const PHOTO_VERIFICATION_STATUSES = ['pending', 'passed', 'failed', 'expired'] as const
export type PhotoVerificationStatus = (typeof PHOTO_VERIFICATION_STATUSES)[number]

/**
 * Why a selfie check did not pass, as far as the member is told:
 *
 * - `no_match`: the selfie was live and the face is not the one in the main photo.
 * - `not_live`: the provider did not accept the selfie as a live person.
 * - `unclear`: the provider could not decide (it asks for a human review, which Compass does not do).
 * - `abandoned`: the member left the provider's page before finishing, or it timed out.
 */
export const PHOTO_VERIFICATION_FAILURES = ['no_match', 'not_live', 'unclear', 'abandoned'] as const
export type PhotoVerificationFailure = (typeof PHOTO_VERIFICATION_FAILURES)[number]

/**
 * What one photo answered when it was compared with a verified one: the same person, not the same
 * person, no face found in it (a landscape, a pet), or the provider could not answer.
 */
export const PHOTO_COMPARISONS = ['match', 'no_match', 'no_face', 'error'] as const
export type PhotoComparison = (typeof PHOTO_COMPARISONS)[number]

/** What `/verify-photo` needs to draw itself: `get-photo-verification`. */
export type PhotoVerificationState = {
  /** False where no provider is set up: the page then says the check is not available. */
  configured: boolean
  /** ISO time the current main photo was verified, or null. */
  verifiedAt: string | null
  /** The selfie is compared with the main photo, so there has to be one. */
  hasMainPhoto: boolean
  /** How many photos the profile shows, and how many of them are verified. */
  photoCount: number
  verifiedPhotoCount: number
  /** A moderator asked for it: the account is on hold until the main photo is verified. */
  required: boolean
  /** The member's latest selfie check, whatever its outcome. */
  latest: {
    status: PhotoVerificationStatus
    failure: PhotoVerificationFailure | null
    createdTime: string
  } | null
  /** Selfie checks left in the current 24 hours. */
  attemptsLeft: number
}

type WithPhotoVerification = {
  main_photo_verified_at?: string | Date | null
  pinned_url?: string | null
  verified_photo_urls?: string[] | null
}

/** True when the profile's main photo is verified. Takes the profile as any endpoint sends it. */
export const hasVerifiedMainPhoto = (profile: WithPhotoVerification | null | undefined) =>
  !!profile?.main_photo_verified_at && !!profile.pinned_url

/** True when this photo of the profile is verified. */
export const isVerifiedPhoto = (
  profile: WithPhotoVerification | null | undefined,
  url: string | null | undefined,
) => !!url && !!profile?.verified_photo_urls?.includes(url)
