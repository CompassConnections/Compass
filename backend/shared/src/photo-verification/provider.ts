import {PhotoComparison, PhotoVerificationFailure} from 'common/photo-verification'

import {diditConfigured, diditProvider} from './didit'

/**
 * The outside service that checks a live selfie against a photo (docs/photo-verification.md).
 *
 * Everything the rest of the code needs from it is in this interface, so another provider is one
 * file beside `didit.ts` and a line in `getPhotoVerificationProvider`.
 */

export type PhotoBytes = {bytes: Buffer; contentType: string}

export type VerificationSession = {
  /** The provider's id for the session, kept to ask for its decision and to delete it. */
  sessionId: string
  /** The provider's page, where the member takes the selfie. */
  url: string
}

/** What a session came to. `pending` while the member has not finished. */
export type SessionDecision =
  | {status: 'pending'}
  | {status: 'passed'}
  | {status: 'failed'; failure: PhotoVerificationFailure}

/** Two photos compared, face with face (`PHOTO_COMPARISONS`). */
export type FaceComparison = PhotoComparison

export interface PhotoVerificationProvider {
  name: string
  /**
   * Opens a session: a live selfie, compared with `reference`. `vendorData` is an opaque id of
   * ours (the attempt's row, never the member), and `callbackUrl` is where the member is sent back.
   */
  createSession(opts: {
    reference: PhotoBytes
    vendorData: string
    callbackUrl: string
    language?: string
  }): Promise<VerificationSession>
  getDecision(sessionId: string): Promise<SessionDecision>
  /** Compares the faces of two photos. Never throws: a failure is `'error'`. */
  compareFaces(photo: PhotoBytes, reference: PhotoBytes): Promise<FaceComparison>
  /** Deletes the session and what the provider kept of it. Never throws. */
  deleteSession(sessionId: string): Promise<void>
}

/** False where no provider is set up (local development, the tests): the feature is then hidden. */
export const photoVerificationConfigured = () => diditConfigured()

export const getPhotoVerificationProvider = (): PhotoVerificationProvider => diditProvider
