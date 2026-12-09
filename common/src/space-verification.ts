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

/**
 * A LinkedIn address as a member types or pastes it, as the link to store: with or without
 * `https://`, any subdomain (`www.`, `fr.`, `uk.`). Null for anything that is not an address on
 * linkedin.com, a bare handle included: "jane" could be a typo for nothing at all, and the moderator
 * has to be able to open what is stored.
 *
 * LinkedIn is the main way a request is checked (docs/spaces.md §5.2), which is why it has a field
 * of its own in the form and this test of its own.
 */
export const toLinkedinUrl = (input: string | null | undefined): string | null => {
  const value = (input ?? '').trim()
  if (!value) return null
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`)
    const host = url.hostname.toLowerCase()
    if (host !== 'linkedin.com' && !host.endsWith('.linkedin.com')) return null
    // The domain alone names no one.
    if (url.pathname.replace(/\/+$/, '') === '') return null
    url.protocol = 'https:'
    return url.toString()
  } catch {
    return null
  }
}

/** Whether `input` is an address on linkedin.com that names a page. */
export const isLinkedinUrl = (input: string | null | undefined) => toLinkedinUrl(input) !== null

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
  /** Their LinkedIn profile, when they sent one: the first thing to open. */
  linkedinUrl: string | null
  evidenceUrl: string | null
  evidenceFiles: VerificationEvidenceFile[]
  statedIncome: string | null
  note: string | null
}
