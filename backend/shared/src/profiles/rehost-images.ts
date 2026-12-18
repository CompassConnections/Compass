import {JSONContent} from '@tiptap/core'
import {FIREBASE_STORAGE_URL} from 'common/envs/constants'
import {isOwnImageUrl} from 'common/util/image-url'
import {mapAsync} from 'common/util/promise'
import {YEAR_SECONDS} from 'common/util/time'
import {createHash} from 'crypto'
import {uniq} from 'lodash'
import {Bucket, getBucket} from 'shared/firebase-utils'
import {log} from 'shared/monitoring/log'
import {readBodyWithLimit, safeFetch} from 'shared/safe-fetch'

// A profile imported from a personal site, a Google Doc or a Notion page arrives with its images
// still pointing at whoever hosted the original page. Hotlinking them is a bad deal: the host can
// block the referer or take the file down, Google Docs' `googleusercontent` URLs expire outright,
// every visitor to the profile leaks a request to a third party, and next/image refuses any host
// missing from `remotePatterns` in web/next.config.ts. So we copy each image into our own bucket at
// import time and rewrite the src.

/** Beyond this we stop copying and leave the remaining images pointing at their original host. */
const MAX_IMAGES = 30
const MAX_BYTES_PER_IMAGE = 15 * 1024 ** 2
// A doc with thirty photos sent all at once fills a home connection, and uploads are then cut off.
const CONCURRENT_COPIES = 4
// The storage client retries by itself; one more try, once the others have gone through, is for an
// upload it gave up on.
const SAVE_ATTEMPTS = 2
const FETCH_TIMEOUT_MS = 15_000
const MAX_REDIRECTS = 3

/**
 * Filed under the profile's username rather than its uid, which is what the photo widget now uses
 * (`web/lib/firebase/storage.ts` — the storage rules can only check a uid, and an import may have no
 * signed-in user at all). `deleteUserFiles` sweeps both prefixes, so these still go with the account.
 *
 * `imported`, not the widget's `profiles`, because these are whatever pictures the source page
 * happened to contain — they land in the bio, and only the first owned one gets pinned as the
 * profile photo. The name is cosmetic: the storage rules allow any subfolder of the uid folder, and
 * nothing reads the segment back out of a URL.
 */
const storageFolder = (username: string) => `user-images/${username}/imported`

/**
 * Where imported images go when there is no user to file them under — no signed-in user and no
 * username, which is what a script calling the import handler directly looks like. The dash makes
 * it a name `cleanUsername` can never produce, so it can never collide with a real profile's folder
 * or be swept away by that profile's `deleteUserFiles`.
 */
export const FALLBACK_IMAGE_FOLDER_NAME = 'unclaimed-imports'

// Only what a browser will actually render in an <img>. Anything else (svg above all — it executes
// script when opened directly) we leave alone rather than serve from our own origin.
const EXTENSION_BY_CONTENT_TYPE: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/avif': 'avif',
}

const DATA_IMAGE = /^data:(image\/[a-z]+);base64,(.+)$/s

/**
 * Hosts we already serve, or that next/image is already configured for — nothing to copy.
 *
 * The first entry is derived rather than written out because it is wherever {@link downloadUrl}
 * actually points, and that moves with the environment: under the Storage emulator it is
 * `localhost:9199`. A hardcoded list could never contain that, so a copy that had just been written
 * to our own bucket read back as somebody else's — which is how a local import ended up with the
 * photo in its bio and no profile picture pinned from it.
 */
const OWN_HOSTS = uniq([
  new URL(FIREBASE_STORAGE_URL).hostname.toLowerCase(),
  'firebasestorage.googleapis.com',
  'storage.googleapis.com',
  'compassmeet.com',
  'www.compassmeet.com',
])

/**
 * Copies every externally hosted image in `content` into `username`'s own folder in our storage
 * bucket and returns the content with those `src`s rewritten. Never throws: an image we cannot copy
 * keeps its original URL, which is exactly the behaviour we had before.
 */
export async function rehostExternalImages(
  content: JSONContent,
  username: string,
): Promise<JSONContent> {
  try {
    const srcs = uniq(collectImageSrcs(content)).filter(shouldRehost)
    if (srcs.length === 0) return content

    const bucket = getBucket()
    const folder = storageFolder(username)
    const rehosted = srcs.slice(0, MAX_IMAGES)
    if (srcs.length > rehosted.length) {
      log('Too many images to rehost; leaving the rest hotlinked', {
        total: srcs.length,
        rehosting: rehosted.length,
      })
    }

    const results = await mapAsync(
      rehosted,
      async (src) => [src, await rehostOne(src, bucket, folder)] as const,
      CONCURRENT_COPIES,
    )
    const urlBySrc = Object.fromEntries(results.filter(([, url]) => !!url)) as Record<
      string,
      string
    >

    log('Rehosted imported images', {found: srcs.length, copied: Object.keys(urlBySrc).length})
    return dropEmbeddedImages(rewriteImageSrcs(content, urlBySrc))
  } catch (error) {
    // An import that arrives with hotlinked images is still worth far more than a failed import.
    log('Rehosting images failed; keeping the original URLs', {error})
    return dropEmbeddedImages(content)
  }
}

async function rehostOne(src: string, bucket: Bucket, folder: string): Promise<string | undefined> {
  try {
    // Named after the source URL rather than a nanoid, so re-importing the same page overwrites the
    // copy instead of piling up a second one. `llm-extract-profile` caches its result for a day too,
    // which only works if these URLs are stable.
    const hash = createHash('sha256').update(src).digest('hex').slice(0, 32)

    // The extension is only known after the fetch, so look for an already-copied object under any
    // of the extensions we accept before paying for the download.
    for (const ext of uniq(Object.values(EXTENSION_BY_CONTENT_TYPE))) {
      const existing = bucket.file(`${folder}/${hash}.${ext}`)
      const [exists] = await existing.exists()
      if (exists) return downloadUrl(bucket, existing.name)
    }

    const fetched = await fetchImage(src)
    if (!fetched) return undefined

    const path = `${folder}/${hash}.${fetched.ext}`
    for (let attempt = 1; ; attempt++) {
      try {
        await bucket.file(path).save(fetched.buffer, {
          public: true,
          metadata: {
            contentType: fetched.contentType,
            cacheControl: `public, max-age=${YEAR_SECONDS}`,
          },
        })
        break
      } catch (error) {
        if (attempt >= SAVE_ATTEMPTS) throw error
      }
    }
    return downloadUrl(bucket, path)
  } catch (error) {
    // The storage client's errors quote the whole request: the first lines say what happened.
    const reason = error instanceof Error ? error.message.slice(0, 300) : error
    log('Failed to rehost image', {src: src.slice(0, 200), error: reason})
    return undefined
  }
}

/** A photo written into the page, `data:image/jpeg;base64,…`: Google Docs exports hold theirs this way. */
function decodeDataImage(src: string) {
  const [, contentType, data] = src.match(DATA_IMAGE) ?? []
  const ext = EXTENSION_BY_CONTENT_TYPE[contentType]
  const buffer = Buffer.from(data ?? '', 'base64')
  if (!ext || !buffer.length || buffer.length > MAX_BYTES_PER_IMAGE) return undefined
  return {buffer, contentType, ext}
}

async function fetchImage(src: string) {
  if (DATA_IMAGE.test(src)) return decodeDataImage(src)

  let response: Response
  try {
    response = await safeFetch(src, {
      timeoutMs: FETCH_TIMEOUT_MS,
      maxRedirects: MAX_REDIRECTS,
      headers: {Accept: 'image/avif,image/webp,image/png,image/jpeg,*/*;q=0.8'},
    })
  } catch (error) {
    log('Image fetch failed', {src, error})
    return undefined
  }

  if (!response.ok) {
    log('Image fetch failed', {src, status: response.status})
    return undefined
  }

  const contentType = (response.headers.get('content-type') ?? '')
    .split(';')[0]
    .trim()
    .toLowerCase()
  const ext = EXTENSION_BY_CONTENT_TYPE[contentType]
  if (!ext) {
    log('Skipping image with unsupported content type', {src, contentType})
    return undefined
  }

  let buffer: Buffer
  try {
    buffer = await readBodyWithLimit(response, MAX_BYTES_PER_IMAGE)
  } catch (error) {
    log('Skipping oversized or unreadable image', {src, error})
    return undefined
  }

  return {buffer, contentType, ext}
}

/**
 * The first image in the document that we serve ourselves — the one worth pinning as the profile
 * photo. Deliberately never an image left hotlinked: an avatar is rendered through next/image
 * everywhere, which 400s on any host missing from `remotePatterns`. Stricter than {@link isOwnHost}:
 * a page can embed an image from somebody else's bucket on the same Google host, and the profile
 * schema refuses that as a `pinned_url` (see `isOwnImageUrl`).
 */
export function firstOwnedImageSrc(content: JSONContent): string | undefined {
  return collectImageSrcs(content).find(isOwnImageUrl)
}

/** Longer than this, the text next to a photo is a paragraph of the page and not a caption. */
const CAPTION_MAX_LENGTH = 150
// Google Docs leaves these around an image: a paragraph holding nothing else is still empty.
const INVISIBLE = /[\u200b-\u200d\u2060\ufeff]/g

const shownText = (node: JSONContent): string =>
  ((node.text ?? '') + (node.content ?? []).map(shownText).join('')).replace(INVISIBLE, '')

/**
 * The bio without the photo that became the profile picture, which is otherwise shown twice on the
 * profile: at the top, and again where the page had it.
 *
 * It stays where the page says something about it, since those words would be left pointing at
 * nothing: a short paragraph right after it or around it (a caption), or a line ending in a colon
 * right before it ("here is how I look:"). Counted on 39 date-me docs with photos in December 2026:
 * six had such words. This rule kept the photo in all six and in seven more, and took it out of 26.
 *
 * Only the first image of the page is ever taken out, from a paragraph, a heading or a place of its
 * own: one inside a list or a table is left alone. A paragraph of several photos loses the first and
 * keeps its words, which still introduce the others.
 */
export function dropPinnedPhoto(content: JSONContent, pinnedUrl: string | undefined): JSONContent {
  const blocks = content.content ?? []
  const at = blocks.findIndex((block) => collectImageSrcs(block).length > 0)
  if (!pinnedUrl || at < 0) return content
  const block = blocks[at]
  const srcs = collectImageSrcs(block)
  if (srcs[0] !== pinnedUrl || !['image', 'paragraph', 'heading'].includes(block.type ?? '')) {
    return content
  }

  if (srcs.length === 1) {
    const near = (step: number) => {
      for (let i = at + step; i >= 0 && i < blocks.length; i += step) {
        if (shownText(blocks[i]).trim() || collectImageSrcs(blocks[i]).length) return blocks[i]
      }
      return undefined
    }
    const isCaption = (node: JSONContent | undefined) =>
      node?.type === 'paragraph' &&
      collectImageSrcs(node).length <= (node === block ? 1 : 0) &&
      shownText(node).trim().length > 0 &&
      shownText(node).trim().length <= CAPTION_MAX_LENGTH
    const before = near(-1)
    const introduced =
      !!before && !collectImageSrcs(before).length && shownText(before).trim().endsWith(':')
    const alone = !shownText(block).trim()
    if (isCaption(block) || (alone && (isCaption(near(1)) || introduced))) return content
  }

  let taken = false
  const without = (node: JSONContent): JSONContent[] => {
    if (!taken && node.type === 'image' && node.attrs?.src === pinnedUrl) {
      taken = true
      return []
    }
    return [node.content ? {...node, content: node.content.flatMap(without)} : node]
  }
  const rest = without(block).filter(
    (node) => shownText(node).trim() || collectImageSrcs(node).length,
  )
  // A page that was this photo and nothing else keeps it: a bio cannot be empty.
  if (blocks.length === 1 && !rest.length) return content
  return {...content, content: [...blocks.slice(0, at), ...rest, ...blocks.slice(at + 1)]}
}

function shouldRehost(src: string): boolean {
  return DATA_IMAGE.test(src) || (isHttp(src) && !isOwnHost(src))
}

function isOwnHost(src: string): boolean {
  try {
    return isHttp(src) && OWN_HOSTS.includes(new URL(src).hostname.toLowerCase())
  } catch {
    return false
  }
}

function isHttp(src: string): boolean {
  try {
    const {protocol} = new URL(src)
    return protocol === 'https:' || protocol === 'http:'
  } catch {
    return false
  }
}

function downloadUrl(bucket: Bucket, path: string): string {
  return `${FIREBASE_STORAGE_URL}/v0/b/${bucket.name}/o/${encodeURIComponent(path)}?alt=media`
}

function collectImageSrcs(node: JSONContent): string[] {
  const here = node.type === 'image' && typeof node.attrs?.src === 'string' ? [node.attrs.src] : []
  return [...here, ...(node.content ?? []).flatMap(collectImageSrcs)]
}

/** An embedded photo that was not copied has no address to keep, and would put megabytes in the bio. */
function dropEmbeddedImages(node: JSONContent): JSONContent {
  if (!node.content) return node
  return {
    ...node,
    content: node.content
      .filter((child) => !(child.type === 'image' && DATA_IMAGE.test(child.attrs?.src ?? '')))
      .map(dropEmbeddedImages),
  }
}

function rewriteImageSrcs(node: JSONContent, urlBySrc: Record<string, string>): JSONContent {
  const src = node.type === 'image' ? node.attrs?.src : undefined
  const replacement = typeof src === 'string' ? urlBySrc[src] : undefined

  return {
    ...node,
    ...(replacement ? {attrs: {...node.attrs, src: replacement}} : {}),
    ...(node.content
      ? {content: node.content.map((child) => rewriteImageSrcs(child, urlBySrc))}
      : {}),
  }
}
