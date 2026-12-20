import {ENV_CONFIG, WEB_URL} from 'common/envs/constants'
import {PROD_CONFIG} from 'common/envs/prod'
import {ownStorageBucketOf} from 'common/util/image-url'
import {log} from 'shared/monitoring/log'

import type {PhotoBytes} from './provider'

const TIMEOUT_MS = 15_000

/** Widths the web app's image optimizer serves (`deviceSizes`); tried from the largest that fits. */
const PROXY_WIDTHS = [1080, 640]

/**
 * The buckets whose photos can be verified: this environment's, and production's (the dev data
 * is seeded with production photos).
 *
 * A mark is given to the address of a photo, so it is worth what the bucket's rules are worth:
 * the file at that address must not be replaceable (`backend/firebase/storage.rules` refuses it).
 * In production that leaves out the dev bucket, which anyone can sign up to write in and whose
 * rules are deployed apart: a profile may show a photo kept there, but it is never verified.
 */
const VERIFIABLE_BUCKETS = [
  ENV_CONFIG.firebaseConfig.storageBucket,
  PROD_CONFIG.firebaseConfig.storageBucket,
]

/** Whether a photo at this address can be verified: an object in a bucket we vouch for. */
export const isVerifiablePhotoUrl = (url: string) => {
  const bucket = ownStorageBucketOf(url)
  return !!bucket && VERIFIABLE_BUCKETS.includes(bucket)
}

/**
 * The bytes of one of a member's profile photos, at most `maxBytes`, or null.
 *
 * A photo URL is whatever the member's profile holds, so it is only fetched when it is an object
 * of our own storage, in a bucket whose photos can be verified (`isVerifiablePhotoUrl`): this
 * request must never go to a server a member chose.
 * A file over the limit is asked again, smaller, of the web app's own image optimizer.
 */
export async function fetchProfilePhoto(url: string, maxBytes: number): Promise<PhotoBytes | null> {
  if (!isVerifiablePhotoUrl(url)) return null
  const sources = [
    url,
    ...PROXY_WIDTHS.map((w) => `${WEB_URL}/_next/image?url=${encodeURIComponent(url)}&w=${w}&q=80`),
  ]
  for (const source of sources) {
    try {
      const res = await fetch(source, {
        // The optimizer answers with WebP or AVIF by default; the provider takes JPEG, PNG and WebP.
        headers: {Accept: 'image/webp,image/jpeg,image/png'},
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
      if (!res.ok) continue
      const contentType = (res.headers.get('content-type') ?? '').split(';')[0].trim()
      if (!/^image\/(jpeg|png|webp)$/.test(contentType)) continue
      const bytes = Buffer.from(await res.arrayBuffer())
      if (bytes.length > 0 && bytes.length <= maxBytes) return {bytes, contentType}
    } catch (e) {
      log.warn('Could not fetch a profile photo for verification', {error: String(e)})
    }
  }
  return null
}
