import {debug} from 'common/logger'
import qrcode from 'qrcode-generator'
import {compassUrl} from 'web/lib/util/compass-url'

/**
 * Pictures for the Word and PDF exports, as JPEG or PNG bytes those formats can embed.
 *
 * Photos are drawn through a canvas, which also turns the WebP, AVIF or HEIC a member may have
 * uploaded into JPEG, and shrinks a full-size original to what a page needs. A photo the browser is
 * not allowed to read (a host that sends no CORS header) is left out rather than failing the export:
 * the file still has every word, and the link to the live profile.
 */

export type EmbeddedImage = {data: Uint8Array; width: number; height: number; type: 'jpg' | 'png'}

const MAX_SIDE = 1200

/** Next's image optimiser on the same origin answers with CORS-safe bytes for any allowed host. */
const viaOptimiser = (url: string) =>
  `${window.location.origin}/_next/image?${new URLSearchParams({url, w: '1080', q: '75'})}`

async function fetchBlob(url: string): Promise<Blob | null> {
  for (const candidate of [url, viaOptimiser(url)]) {
    try {
      const res = await fetch(candidate, {mode: 'cors'})
      if (res.ok) return await res.blob()
    } catch (e) {
      debug('Photo not readable for export', candidate, e)
    }
  }
  return null
}

async function canvasBytes(canvas: HTMLCanvasElement, type: 'jpg' | 'png') {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, type === 'jpg' ? 'image/jpeg' : 'image/png', 0.85),
  )
  if (!blob) return null
  return new Uint8Array(await blob.arrayBuffer())
}

export async function loadPhoto(url: string): Promise<EmbeddedImage | null> {
  const blob = await fetchBlob(url)
  if (!blob) return null
  try {
    const bitmap = await createImageBitmap(blob)
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
    const width = Math.round(bitmap.width * scale)
    const height = Math.round(bitmap.height * scale)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) return null
    context.drawImage(bitmap, 0, 0, width, height)
    bitmap.close()
    const data = await canvasBytes(canvas, 'jpg')
    return data ? {data, width, height, type: 'jpg'} : null
  } catch (e) {
    debug('Photo could not be decoded for export', url, e)
    return null
  }
}

/** The photos that could be read, in order. Fetched together so ten photos are not ten waits. */
export async function loadPhotos(urls: string[]) {
  const photos = await Promise.all(urls.map(loadPhoto))
  return photos.filter((photo): photo is EmbeddedImage => photo != null)
}

/**
 * A QR code to the live profile, black on white with the four-module quiet zone a phone needs.
 * Level M: printed at a few centimetres there is no logo in the middle to make room for.
 */
export async function qrCodePng(url: string, size = 240): Promise<EmbeddedImage | null> {
  // To Compass's own addresses only, like every QR code the site draws (`compassUrl`). The export
  // builds this address itself, so this is a guard and not something a member can run into; without
  // a code the file still has the link in words.
  const href = compassUrl(url)
  if (!href) return null
  const qr = qrcode(0, 'M')
  qr.addData(href)
  qr.make()
  const count = qr.getModuleCount()
  const quiet = 4
  const cell = Math.max(1, Math.floor(size / (count + quiet * 2)))
  const side = cell * (count + quiet * 2)

  const canvas = document.createElement('canvas')
  canvas.width = side
  canvas.height = side
  const context = canvas.getContext('2d')
  if (!context) return null
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, side, side)
  context.fillStyle = '#000000'
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (qr.isDark(row, col)) {
        context.fillRect((col + quiet) * cell, (row + quiet) * cell, cell, cell)
      }
    }
  }
  const data = await canvasBytes(canvas, 'png')
  return data ? {data, width: side, height: side, type: 'png'} : null
}

export const toDataUrl = (image: EmbeddedImage) => {
  let binary = ''
  for (let i = 0; i < image.data.length; i++) binary += String.fromCharCode(image.data[i])
  return `data:image/${image.type === 'jpg' ? 'jpeg' : 'png'};base64,${btoa(binary)}`
}
