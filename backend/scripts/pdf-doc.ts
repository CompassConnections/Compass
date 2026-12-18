// Reads a PDF shared on Google Drive into the rich text the profile import works on: some date-me
// "docs" are a PDF, and the page Drive shows for one holds no text, only a preview picture.
//
// For scripts only. It runs `pdftotext` and `pdfimages` (the poppler tools: `apt install poppler-utils`,
// `brew install poppler`), which the API's image does not have.

import {JSONContent} from '@tiptap/core'
import {execFileSync} from 'child_process'
import {mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync} from 'fs'
import {tmpdir} from 'os'
import {join} from 'path'
import {readBodyWithLimit, safeFetch} from 'shared/safe-fetch'

/** The id of a file shared on Google Drive (`/file/d/<id>/view`, `open?id=`, `uc?id=`), or null. */
export function googleDriveFileId(url: string): string | null {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return null
  }
  if (parsed.hostname !== 'drive.google.com') return null
  const inPath = parsed.pathname.match(/^\/file\/d\/([a-zA-Z0-9_-]+)/)
  if (inPath) return inPath[1]
  const id = parsed.searchParams.get('id')
  return id && /^[a-zA-Z0-9_-]+$/.test(id) && /^\/(open|uc)$/.test(parsed.pathname) ? id : null
}

/** A line that opens a list item, however the PDF's writer drew the bullet. */
const BULLET = /^[-–•●◦▪*]\s+/
/** "1." or "2)": it opens an item too, and keeps its number, as an ordinary paragraph. */
const NUMBERED = /^\d{1,2}[.)]\s+/
const opensItem = (line: string) => BULLET.test(line) || NUMBERED.test(line)
// Left by Google Docs after a bullet, among others: they would end up in the middle of a sentence.
const INVISIBLE = /[\u200b\u200c\u200d\u2060\ufeff]/g

/**
 * The text `pdftotext` gives, as paragraphs. A PDF keeps lines, not paragraphs, so the lines a
 * sentence was wrapped over are joined again: a line follows on from the one before when that one ran
 * to the right margin. An empty line or a new page starts a paragraph, and so does a short line: the
 * end of a paragraph, a title, one item of a list.
 *
 * A short first line without punctuation, with text under it, is taken for a heading, and the lines
 * that follow each other with a bullet for a list.
 */
export function pdfTextToContent(text: string): JSONContent[] {
  const blocks = text
    .replace(INVISIBLE, '')
    .split(/\f|\n[ \t]*\n/)
    .map((block) =>
      block
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
    )
    .filter((lines) => lines.length)

  // How long a line that fills the page is, going by the longer lines of this document.
  const lengths = blocks
    .flat()
    .map((line) => line.length)
    .sort((a, b) => a - b)
  const full = 0.75 * (lengths[Math.floor(lengths.length * 0.75)] ?? 0)

  const content: JSONContent[] = []
  for (const lines of blocks) {
    const paragraphs: string[] = []
    lines.forEach((line, i) => {
      const before = lines[i - 1]
      if (before !== undefined && before.length >= full && !opensItem(line)) {
        // An address cut after a slash goes on without a space.
        paragraphs[paragraphs.length - 1] += (before.endsWith('/') ? '' : ' ') + line
      } else {
        paragraphs.push(line)
      }
    })
    paragraphs.forEach((paragraph, i) => {
      const asParagraph = (text: string) => ({type: 'paragraph', content: [{type: 'text', text}]})
      if (BULLET.test(paragraph)) {
        const item = {type: 'listItem', content: [asParagraph(paragraph.replace(BULLET, ''))]}
        const last = content[content.length - 1]
        // Only the list this block started: a list of the block before is another list.
        if (i > 0 && last?.type === 'bulletList') last.content?.push(item)
        else content.push({type: 'bulletList', content: [item]})
        return
      }
      const isHeading =
        i === 0 &&
        paragraphs.length > 1 &&
        paragraph.length <= 50 &&
        !/[.,:;!?]/.test(paragraph) &&
        !opensItem(paragraph)
      content.push(
        isHeading
          ? {type: 'heading', attrs: {level: 2}, content: [{type: 'text', text: paragraph}]}
          : asParagraph(paragraph),
      )
    })
  }
  return content
}

const MIME_BY_EXTENSION: Record<string, string> = {jpg: 'image/jpeg', png: 'image/png'}
/** Smaller than this is a bullet, a rule or an icon, not a photo. */
const MIN_PHOTO_SIDE = 120

/** The photos of a PDF file, in the order it holds them, each as a `data:` address. */
function pdfPhotos(file: string, folder: string): string[] {
  // "page num type width height …": a "smask" is the transparency of the image before it, not a picture.
  const listed = execFileSync('pdfimages', ['-list', file], {encoding: 'utf8'})
    .split('\n')
    .slice(2)
    .map((line) => line.trim().split(/\s+/))
    .filter((cells) => cells.length > 4)
    .map(([, , type, width, height]) => ({type, width: Number(width), height: Number(height)}))
  // `-all` writes each image as the PDF holds it: a JPEG stays one, the others become PNG.
  execFileSync('pdfimages', ['-all', file, join(folder, 'image')])
  const written = readdirSync(folder)
    .filter((name) => name.startsWith('image-'))
    .sort()
  if (written.length !== listed.length) return []
  return written.flatMap((name, i) => {
    const {type, width, height} = listed[i]
    const mime = MIME_BY_EXTENSION[name.split('.').pop() ?? '']
    if (type !== 'image' || !mime || Math.min(width, height) < MIN_PHOTO_SIDE) return []
    return [`data:${mime};base64,${readFileSync(join(folder, name)).toString('base64')}`]
  })
}

/**
 * The PDF behind a Google Drive link, as rich text: its paragraphs, then its photos. Throws when the
 * file is not shared with everyone, is not a PDF, or holds no text (a scan).
 */
export async function readDrivePdf(
  fileId: string,
  limits: {maxBytes: number; timeoutMs: number},
): Promise<JSONContent> {
  const response = await safeFetch(
    `https://drive.usercontent.google.com/download?id=${fileId}&export=download`,
    {timeoutMs: limits.timeoutMs},
  )
  if (!response.ok) throw new Error(`Google Drive answered ${response.status} for the file`)
  const pdf = await readBodyWithLimit(response, limits.maxBytes)
  // A private file, or one too large for Drive to hand over directly, comes back as a web page.
  if (pdf.subarray(0, 5).toString('latin1') !== '%PDF-') {
    throw new Error('the Google Drive file is not a PDF that anyone with the link can download')
  }

  const folder = mkdtempSync(join(tmpdir(), 'compass-pdf-'))
  try {
    const file = join(folder, 'doc.pdf')
    writeFileSync(file, pdf)
    const text = execFileSync('pdftotext', ['-enc', 'UTF-8', file, '-'], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 ** 2,
    })
    const paragraphs = pdfTextToContent(text)
    if (!paragraphs.length) throw new Error('the PDF holds no text (a scan?)')
    const photos = pdfPhotos(file, folder).map((src) => ({type: 'image', attrs: {src}}))
    return {type: 'doc', content: [...paragraphs, ...photos]}
  } finally {
    rmSync(folder, {recursive: true, force: true})
  }
}
