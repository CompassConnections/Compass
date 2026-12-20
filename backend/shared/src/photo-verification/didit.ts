import {IS_PROD} from 'common/envs/constants'
import {PhotoVerificationFailure} from 'common/photo-verification'
import {log} from 'shared/monitoring/log'

import type {
  FaceComparison,
  PhotoBytes,
  PhotoVerificationProvider,
  SessionDecision,
  VerificationSession,
} from './provider'

/**
 * Didit (https://docs.didit.me), behind `PhotoVerificationProvider`.
 *
 * A session runs the "Biometric Authentication" workflow made in Didit's console: a liveness check,
 * then a face match of the live selfie with the `portrait_image` we send, which is the member's
 * main photo. No identity document. `DIDIT_WORKFLOW_ID` is that workflow's id and `DIDIT_API_KEY`
 * the application's key; without both the feature is off (`diditConfigured`). Which pair an
 * environment reads, and which kind of key it accepts: `diditCredentials`.
 *
 * Set the workflow's liveness method to flashing or 3D action, not passive: a random light pattern
 * is the hardest thing for a video prepared in advance to answer.
 *
 * What is sent: the main photo, a selfie taken on Didit's own page, and for the other photos two
 * profile photos at a time. `vendor_data` is the id of the attempt, never of the member. Each
 * session is deleted once it is settled, and the face match calls are not saved
 * (`save_api_request=false`).
 */

const BASE_URL = 'https://verification.didit.me/v3'
const TIMEOUT_MS = 20_000

/** The portrait of a session, and each image of a face match: Didit's own limits. */
export const DIDIT_MAX_PORTRAIT_BYTES = 2 * 1024 * 1024
export const DIDIT_MAX_FACE_MATCH_BYTES = 5 * 1024 * 1024

/** How the key of a sandbox application starts. Its checks are simulated: every face matches. */
const SANDBOX_KEY_PREFIX = 'sk_test_'

/**
 * The key and the workflow, or null when the feature is off.
 *
 * The names are the same in every environment: what differs is what is fed to them. The deployed
 * APIs read their own project's Secret Manager; a developer's machine keeps the sandbox pair in
 * `.env.dev` and the live pair in `.env.prod`, and the local run script loads the one of the
 * environment it starts (`scripts/run_local.sh`).
 *
 * The kind of key must still fit the environment, as a net under that: a sandbox key approves
 * everyone, so in production it would put the mark on photos nobody compared, and a live key in
 * dev would send real selfies and a bill for test accounts. Either is refused.
 */
export function diditCredentials(
  env: Record<string, string | undefined> = process.env,
  isProd = IS_PROD,
): {apiKey: string; workflowId: string} | null {
  const apiKey = env.DIDIT_API_KEY
  const workflowId = env.DIDIT_WORKFLOW_ID
  if (!apiKey || !workflowId) return null
  if (apiKey.startsWith(SANDBOX_KEY_PREFIX) === isProd) return null
  return {apiKey, workflowId}
}

export const diditConfigured = () => !!diditCredentials()

const headers = (): Record<string, string> => ({'x-api-key': diditCredentials()?.apiKey ?? ''})

const record = (value: unknown): Record<string, any> =>
  value && typeof value === 'object' ? (value as Record<string, any>) : {}

/** Didit's statuses are documented in title case and shown in capitals in places. */
const norm = (status: unknown) =>
  String(status ?? '')
    .trim()
    .toLowerCase()

const anyDeclined = (checks: unknown) =>
  Array.isArray(checks) && checks.some((check) => norm(record(check).status) === 'declined')

/**
 * A session's decision, from the body of `GET /session/{id}/decision/`.
 *
 * Only "Approved" passes. "In Review" is Didit asking for a human to look, which nobody at Compass
 * does for a selfie, so it is a failure the member can retry. Exported for the tests.
 */
export function toSessionDecision(body: unknown): SessionDecision {
  const decision = record(body)
  const status = norm(decision.status)
  if (status === 'approved') return {status: 'passed'}
  if (status === 'declined') {
    const failure: PhotoVerificationFailure = anyDeclined(decision.liveness_checks)
      ? 'not_live'
      : anyDeclined(decision.face_matches)
        ? 'no_match'
        : 'unclear'
    return {status: 'failed', failure}
  }
  if (status === 'in review') return {status: 'failed', failure: 'unclear'}
  if (status === 'abandoned' || status === 'expired' || status === 'kyc expired') {
    return {status: 'failed', failure: 'abandoned'}
  }
  // "Not Started", "In Progress", "Resubmitted", and anything this code does not know yet.
  return {status: 'pending'}
}

/** The answer of `POST /face-match/`. Exported for the tests. */
export function toFaceComparison(body: unknown): FaceComparison {
  const match = record(record(body).face_match)
  const status = norm(match.status)
  if (status === 'approved') return 'match'
  const risks: string[] = Array.isArray(match.warnings)
    ? match.warnings.map((warning: unknown) => String(record(warning).risk ?? ''))
    : []
  if (risks.includes('NO_REFERENCE_IMAGE')) return 'no_face'
  if (status === 'declined') return 'no_match'
  return 'error'
}

const extensionOf = (contentType: string) => contentType.split('/')[1]?.split(';')[0] || 'jpg'

async function createSession(opts: {
  reference: PhotoBytes
  vendorData: string
  callbackUrl: string
  language?: string
}): Promise<VerificationSession> {
  const res = await fetch(`${BASE_URL}/session/`, {
    method: 'POST',
    headers: {...headers(), 'Content-Type': 'application/json'},
    body: JSON.stringify({
      workflow_id: diditCredentials()?.workflowId,
      vendor_data: opts.vendorData,
      callback: opts.callbackUrl,
      portrait_image: opts.reference.bytes.toString('base64'),
      ...(opts.language ? {language: opts.language} : {}),
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  const body = record(await res.json().catch(() => ({})))
  if (!res.ok || !body.session_id || !body.url) {
    // The body of a refusal names no member: it is Didit's message about the request.
    log.error('Didit refused to open a session', {http: res.status, body})
    throw new Error(`Didit session creation failed (${res.status})`)
  }
  return {sessionId: String(body.session_id), url: String(body.url)}
}

async function getDecision(sessionId: string): Promise<SessionDecision> {
  const res = await fetch(`${BASE_URL}/session/${encodeURIComponent(sessionId)}/decision/`, {
    headers: headers(),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!res.ok) throw new Error(`Didit decision lookup failed (${res.status})`)
  return toSessionDecision(await res.json())
}

async function compareFaces(photo: PhotoBytes, reference: PhotoBytes): Promise<FaceComparison> {
  try {
    const form = new FormData()
    const blob = (p: PhotoBytes) => new Blob([new Uint8Array(p.bytes)], {type: p.contentType})
    form.append('user_image', blob(photo), `photo.${extensionOf(photo.contentType)}`)
    form.append('ref_image', blob(reference), `reference.${extensionOf(reference.contentType)}`)
    form.append('save_api_request', 'false')
    const res = await fetch(`${BASE_URL}/face-match/`, {
      method: 'POST',
      headers: headers(),
      body: form,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!res.ok) {
      log.warn('Didit face match refused', {http: res.status})
      return 'error'
    }
    return toFaceComparison(await res.json())
  } catch (e) {
    log.warn('Didit face match failed', {error: String(e)})
    return 'error'
  }
}

async function deleteSession(sessionId: string): Promise<void> {
  try {
    const res = await fetch(`${BASE_URL}/session/${encodeURIComponent(sessionId)}/delete/`, {
      method: 'DELETE',
      headers: {...headers(), 'Content-Type': 'application/json'},
      body: JSON.stringify({retain_face_embeddings: false}),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    // Logged as an error: a session left at the provider is a selfie kept longer than /privacy says.
    if (!res.ok) log.error('Didit session could not be deleted', {http: res.status, sessionId})
  } catch (e) {
    log.error('Didit session could not be deleted', {error: String(e), sessionId})
  }
}

export const diditProvider: PhotoVerificationProvider = {
  name: 'didit',
  createSession,
  getDecision,
  compareFaces,
  deleteSession,
}
