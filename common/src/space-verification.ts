import {type ImpactPath, type SpaceSlug} from 'common/spaces'

/**
 * Requests for the Verified badge of a verifiable space (docs/spaces.md §5.2): what the member's form
 * and the moderator's queue share. Everything a member sends here is read by moderators only and is
 * deleted once the request is decided.
 */

/** The promise made to the member after sending ("We answer within a day"), and the age at which the
 *  queue warns the moderator that it is being broken. */
export const VERIFICATION_ANSWER_DAYS = 1

/** Receipts for one year: a handful of files, or one annual statement. */
export const MAX_VERIFICATION_FILES = 10

/** The private bucket's rules refuse anything larger (backend/firebase/private-storage.rules). */
export const MAX_VERIFICATION_FILE_BYTES = 20 * 1024 * 1024

/** What a receipt may be: a photo, a scan or a PDF. */
export const VERIFICATION_FILE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
  'application/pdf',
]

/**
 * Where a member's evidence files live in the private bucket. Its rules let a member read and write
 * only under `private-images/<their own uid>/`, and the API accepts only paths under this folder, so
 * a request can never point at someone else's file.
 */
export const verificationFilesPrefix = (userId: string) => `private-images/${userId}/verification/`

/** Whether `path` names one file directly inside the member's own evidence folder. */
export const isOwnVerificationFile = (path: string, userId: string) => {
  const prefix = verificationFilesPrefix(userId)
  if (!path.startsWith(prefix)) return false
  const name = path.slice(prefix.length)
  return name.length > 0 && !name.includes('/') && name !== '.' && name !== '..'
}

/** One evidence file as the moderator's queue gets it: a name to show and a link that soon expires. */
export type VerificationEvidenceFile = {
  name: string
  /** A signed read URL on the private bucket. Null when the file could not be signed (it is gone). */
  url: string | null
}

/** One request waiting for a decision, as the admin queue reads it. Never sent to a non-admin. */
export type SpaceVerificationRequestAdmin = {
  id: number
  createdTime: string
  userId: string
  name: string
  username: string
  avatarUrl?: string
  space: SpaceSlug
  /** The path the evidence is meant to show. */
  path: ImpactPath
  /** The member's paths in the space today. Empty when they have left it since asking. */
  currentPaths: ImpactPath[]
  verifiedPaths: ImpactPath[]
  /** False when the member left the space, or was removed, after sending the request. */
  isMember: boolean
  evidenceUrl: string | null
  evidenceFiles: VerificationEvidenceFile[]
  statedIncome: string | null
  note: string | null
}
