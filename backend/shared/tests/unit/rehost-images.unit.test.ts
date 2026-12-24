import {JSONContent} from '@tiptap/core'
import {createHash} from 'crypto'
import {lookup} from 'dns/promises'
import * as firebaseUtils from 'shared/firebase-utils'
import {
  dropPinnedPhoto,
  firstOwnedImageSrc,
  rehostExternalImages,
} from 'shared/profiles/rehost-images'
import {Readable} from 'stream'

jest.mock('shared/firebase-utils')
jest.mock('dns/promises', () => ({lookup: jest.fn()}))
// `safeFetch` sends its requests with undici's own `fetch`: handed here to the global one, which is
// the one these tests answer for.
jest.mock('undici', () => ({
  Agent: jest.fn(),
  fetch: (...args: Parameters<typeof fetch>) => global.fetch(...args),
}))
jest.mock('shared/monitoring/log', () => ({log: jest.fn()}))

const lookupMock = lookup as unknown as jest.Mock

const USERNAME = 'awlego'
const BUCKET = 'compass-57c3c.firebasestorage.app'
const FOLDER = `user-images/${USERNAME}/imported`

/** A bio holding one image per src, in the shape tiptap stores. */
const docWithImages = (...srcs: string[]): JSONContent => ({
  type: 'doc',
  content: [
    {type: 'paragraph', content: [{type: 'text', text: 'hi'}]},
    ...srcs.map((src) => ({type: 'image', attrs: {src, alt: 'a photo'}})),
  ],
})

const imageSrcs = (doc: JSONContent): string[] =>
  (doc.content ?? []).filter((n) => n.type === 'image').map((n) => n.attrs?.src)

function mockBucket(opts: {existingFiles?: string[]; failingSaves?: number} = {}) {
  let failures = opts.failingSaves ?? 0
  const saved: {path: string; buffer: Buffer; options: any}[] = []
  const bucket = {
    // One of our own buckets (the dev one): a copy in any other bucket is not ours, and is taken out
    // of the bio like any image hosted elsewhere.
    name: BUCKET,
    file: (path: string) => ({
      name: path,
      exists: async () => [opts.existingFiles?.includes(path) ?? false],
      save: async (buffer: Buffer, options: any) => {
        if (failures-- > 0) throw new Error('read ECONNRESET')
        saved.push({path, buffer, options})
      },
    }),
  }
  ;(firebaseUtils.getBucket as jest.Mock).mockReturnValue(bucket)
  return {saved}
}

function mockImageResponse(body = 'jpeg-bytes', contentType = 'image/jpeg') {
  return {
    ok: true,
    status: 200,
    url: 'https://awlego.com/a.jpg',
    headers: new Headers({'content-type': contentType}),
    // The body is read as a stream so it can be cut off at the size ceiling, not with
    // `arrayBuffer()` — which buffers whatever the far end sends before anyone can object.
    body: Readable.from([Buffer.from(body)]),
    arrayBuffer: async () => Buffer.from(body),
  } as unknown as Response
}

describe('rehostExternalImages', () => {
  let fetchSpy: jest.SpyInstance

  beforeEach(() => {
    jest.resetAllMocks()
    fetchSpy = jest.spyOn(global, 'fetch')
    // Every hostname is public unless a test says otherwise.
    lookupMock.mockResolvedValue([{address: '93.184.216.34', family: 4}])
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('copies an external image into our bucket and rewrites the src', async () => {
    const {saved} = mockBucket()
    fetchSpy.mockResolvedValue(mockImageResponse())

    const result = await rehostExternalImages(
      docWithImages('https://awlego.com/images/dateme/kitchen-dancing.jpg'),
      USERNAME,
    )

    expect(saved).toHaveLength(1)
    expect(saved[0].path).toMatch(new RegExp(`^${FOLDER}/[0-9a-f]{32}\\.jpg$`))
    expect(saved[0].options.public).toBe(true)
    expect(saved[0].options.metadata.contentType).toBe('image/jpeg')
    expect(imageSrcs(result)).toEqual([
      `https://firebasestorage.googleapis.com/v0/b/${BUCKET}/o/${encodeURIComponent(
        saved[0].path,
      )}?alt=media`,
    ])
  })

  it('keeps the rest of the document intact', async () => {
    mockBucket()
    fetchSpy.mockResolvedValue(mockImageResponse())

    const result = await rehostExternalImages(docWithImages('https://awlego.com/a.jpg'), USERNAME)

    expect(result.type).toBe('doc')
    expect(result.content?.[0]).toEqual({type: 'paragraph', content: [{type: 'text', text: 'hi'}]})
    // Attributes other than src survive the rewrite.
    expect(result.content?.[1].attrs?.alt).toBe('a photo')
  })

  it('downloads a repeated src only once', async () => {
    const {saved} = mockBucket()
    fetchSpy.mockResolvedValue(mockImageResponse())

    const result = await rehostExternalImages(
      docWithImages('https://awlego.com/a.jpg', 'https://awlego.com/a.jpg'),
      USERNAME,
    )

    expect(fetchSpy).toHaveBeenCalledTimes(1)
    expect(saved).toHaveLength(1)
    expect(imageSrcs(result)[0]).toEqual(imageSrcs(result)[1])
  })

  it('reuses an already-copied object without refetching', async () => {
    // The storage key is sha256(src).slice(0, 32) — stable, so a second import of the same page
    // (or a second person importing it) hits the object already in the bucket.
    const existing = `${FOLDER}/${createHash('sha256')
      .update('https://awlego.com/a.jpg')
      .digest('hex')
      .slice(0, 32)}.jpg`
    const {saved} = mockBucket({existingFiles: [existing]})
    fetchSpy.mockResolvedValue(mockImageResponse())

    const result = await rehostExternalImages(docWithImages('https://awlego.com/a.jpg'), USERNAME)

    expect(fetchSpy).not.toHaveBeenCalled()
    expect(saved).toHaveLength(0)
    expect(imageSrcs(result)[0]).toContain(encodeURIComponent(existing))
  })

  it('leaves images we already host alone', async () => {
    const {saved} = mockBucket()
    const src =
      'https://firebasestorage.googleapis.com/v0/b/compass-130ba.firebasestorage.app/o/user-images%2FMartin%2Fa.jpg?alt=media'

    const result = await rehostExternalImages(docWithImages(src), USERNAME)

    expect(fetchSpy).not.toHaveBeenCalled()
    expect(saved).toHaveLength(0)
    expect(imageSrcs(result)).toEqual([src])
  })

  it("copies an image held in somebody else's bucket on a Google host", async () => {
    // By bucket, not by host: the owner of that bucket reads its access logs.
    const {saved} = mockBucket()
    fetchSpy.mockResolvedValue(mockImageResponse())
    const theirs = 'https://firebasestorage.googleapis.com/v0/b/someone-else/o/a.jpg?alt=media'

    const result = await rehostExternalImages(docWithImages(theirs), USERNAME)

    expect(fetchSpy).toHaveBeenCalledTimes(1)
    expect(saved).toHaveLength(1)
    expect(imageSrcs(result)).toEqual([expect.stringContaining(`/v0/b/${BUCKET}/o/`)])
  })

  it('leaves the image out when the fetch fails, and keeps the text', async () => {
    mockBucket()
    fetchSpy.mockResolvedValue({
      ok: false,
      status: 403,
      headers: new Headers(),
    } as unknown as Response)

    const result = await rehostExternalImages(docWithImages('https://awlego.com/a.jpg'), USERNAME)

    expect(imageSrcs(result)).toEqual([])
    expect(result.content).toEqual([{type: 'paragraph', content: [{type: 'text', text: 'hi'}]}])
  })

  it('leaves the image out when the host serves something that is not an image', async () => {
    const {saved} = mockBucket()
    fetchSpy.mockResolvedValue(mockImageResponse('<html>nope</html>', 'text/html; charset=utf-8'))

    const result = await rehostExternalImages(docWithImages('https://awlego.com/a.jpg'), USERNAME)

    expect(saved).toHaveLength(0)
    expect(imageSrcs(result)).toEqual([])
  })

  it('keeps the images it copied when another one fails', async () => {
    const {saved} = mockBucket()
    fetchSpy.mockImplementation(async (input: any) =>
      String(input).includes('broken')
        ? ({ok: false, status: 404, headers: new Headers()} as unknown as Response)
        : mockImageResponse(),
    )

    const result = await rehostExternalImages(
      docWithImages('https://awlego.com/a.jpg', 'https://awlego.com/broken.jpg'),
      USERNAME,
    )

    expect(saved).toHaveLength(1)
    expect(imageSrcs(result)).toEqual([expect.stringContaining(encodeURIComponent(saved[0].path))])
  })

  it('takes out the paragraph that held nothing but an image it could not copy', async () => {
    mockBucket()
    fetchSpy.mockResolvedValue({
      ok: false,
      status: 403,
      headers: new Headers(),
    } as unknown as Response)

    const result = await rehostExternalImages(
      {
        type: 'doc',
        content: [
          {type: 'paragraph', content: [{type: 'text', text: 'hi'}]},
          {type: 'paragraph', content: [{type: 'image', attrs: {src: 'https://awlego.com/a.jpg'}}]},
        ],
      },
      USERNAME,
    )

    expect(result.content).toEqual([{type: 'paragraph', content: [{type: 'text', text: 'hi'}]}])
  })

  it('never fetches an address inside our own network', async () => {
    mockBucket()
    lookupMock.mockResolvedValue([{address: '169.254.169.254', family: 4}])

    const result = await rehostExternalImages(
      docWithImages('https://metadata.example.com/a.jpg'),
      USERNAME,
    )

    expect(fetchSpy).not.toHaveBeenCalled()
    expect(imageSrcs(result)).toEqual([])
  })

  it('re-checks the address after a redirect', async () => {
    mockBucket()
    lookupMock.mockImplementation(async (hostname: string) =>
      hostname === 'evil.example.com'
        ? [{address: '93.184.216.34', family: 4}]
        : [{address: '127.0.0.1', family: 4}],
    )
    fetchSpy.mockResolvedValue({
      ok: false,
      status: 302,
      headers: new Headers({location: 'http://localhost:8080/secret'}),
    } as unknown as Response)

    const result = await rehostExternalImages(
      docWithImages('https://evil.example.com/a.jpg'),
      USERNAME,
    )

    // The first hop was allowed; the redirect target was not followed.
    expect(fetchSpy).toHaveBeenCalledTimes(1)
    expect(imageSrcs(result)).toEqual([])
  })

  it('rejects a src that is neither http(s) nor an embedded photo', async () => {
    mockBucket()

    const result = await rehostExternalImages(docWithImages('file:///etc/passwd'), USERNAME)

    expect(fetchSpy).not.toHaveBeenCalled()
    expect(imageSrcs(result)).toEqual([])
  })

  it('copies a photo written into the page, as Google Docs exports them', async () => {
    const {saved} = mockBucket()

    const result = await rehostExternalImages(
      docWithImages('data:image/png;base64,iVBORw0KGgo='),
      USERNAME,
    )

    expect(fetchSpy).not.toHaveBeenCalled()
    expect(saved[0].path).toMatch(new RegExp(`^${FOLDER}/[0-9a-f]{32}\\.png$`))
    expect(saved[0].buffer).toEqual(Buffer.from('iVBORw0KGgo=', 'base64'))
    expect(imageSrcs(result)[0]).toContain(encodeURIComponent(saved[0].path))
  })

  it('tries an upload that was cut off once more', async () => {
    const {saved} = mockBucket({failingSaves: 1})

    const result = await rehostExternalImages(
      docWithImages('data:image/png;base64,iVBORw0KGgo='),
      USERNAME,
    )

    expect(saved).toHaveLength(1)
    expect(imageSrcs(result)[0]).toContain(encodeURIComponent(saved[0].path))
  })

  it('gives up on an upload that fails twice, and leaves the photo out', async () => {
    const {saved} = mockBucket({failingSaves: 2})

    const result = await rehostExternalImages(
      docWithImages('data:image/png;base64,iVBORw0KGgo='),
      USERNAME,
    )

    expect(saved).toHaveLength(0)
    expect(imageSrcs(result)).toEqual([])
  })

  it('drops an embedded image it cannot copy, rather than keep it in the bio', async () => {
    const {saved} = mockBucket()

    const result = await rehostExternalImages(
      docWithImages('data:image/tiff;base64,SUkqAA=='),
      USERNAME,
    )

    expect(saved).toHaveLength(0)
    expect(imageSrcs(result)).toEqual([])
    expect(result.content?.[0].type).toBe('paragraph')
  })

  it('finds images nested anywhere in the document', async () => {
    const {saved} = mockBucket()
    fetchSpy.mockResolvedValue(mockImageResponse())

    const result = await rehostExternalImages(
      {
        type: 'doc',
        content: [
          {
            type: 'blockquote',
            content: [{type: 'image', attrs: {src: 'https://awlego.com/nested.jpg'}}],
          },
        ],
      },
      USERNAME,
    )

    expect(saved).toHaveLength(1)
    expect(result.content?.[0].content?.[0].attrs?.src).toContain(encodeURIComponent(FOLDER))
  })

  it('files the copies under the importing user, not a shared folder', async () => {
    const {saved} = mockBucket()
    fetchSpy.mockResolvedValue(mockImageResponse())

    await rehostExternalImages(docWithImages('https://awlego.com/a.jpg'), 'someone_else')

    expect(saved[0].path).toMatch(/^user-images\/someone_else\/imported\/[0-9a-f]{32}\.jpg$/)
  })

  it('does nothing to a document without images', async () => {
    const doc: JSONContent = {type: 'doc', content: [{type: 'paragraph'}]}

    expect(await rehostExternalImages(doc, USERNAME)).toEqual(doc)
    expect(firebaseUtils.getBucket).not.toHaveBeenCalled()
  })
})

describe('firstOwnedImageSrc', () => {
  it('returns the first image we serve ourselves', async () => {
    const ours =
      'https://firebasestorage.googleapis.com/v0/b/compass-130ba.firebasestorage.app/o/user-images%2Fa%2Fb.jpg?alt=media'

    expect(firstOwnedImageSrc(docWithImages('https://awlego.com/a.jpg', ours))).toEqual(ours)
  })

  it("skips an image in somebody else's bucket on the same Google host", async () => {
    const theirs = 'https://firebasestorage.googleapis.com/v0/b/someone-else/o/a.jpg?alt=media'

    expect(firstOwnedImageSrc(docWithImages(theirs))).toBeUndefined()
  })

  it('never returns an image still hosted elsewhere', async () => {
    // An avatar goes through next/image, which rejects any host not in `remotePatterns`.
    expect(firstOwnedImageSrc(docWithImages('https://awlego.com/a.jpg'))).toBeUndefined()
  })

  it('returns nothing for a document without images', async () => {
    expect(firstOwnedImageSrc({type: 'doc', content: [{type: 'paragraph'}]})).toBeUndefined()
  })
})

describe('dropPinnedPhoto', () => {
  const PHOTO = 'https://s.test/photo.jpg'
  const text = (words: string): JSONContent => ({type: 'text', text: words})
  const p = (...content: JSONContent[]): JSONContent => ({type: 'paragraph', content})
  const h = (words: string): JSONContent => ({type: 'heading', content: [text(words)]})
  const img = (src = PHOTO): JSONContent => ({type: 'image', attrs: {src}})
  const doc = (...content: JSONContent[]): JSONContent => ({type: 'doc', content})
  const LONG = 'I grew up by the sea and moved inland for work. '.repeat(4)

  it('takes the photo out, with the paragraph that held nothing else', () => {
    const page = doc(p(text('F, 36, based in NYC')), p(img()), h('How I spend my time'))
    expect(dropPinnedPhoto(page, PHOTO)).toEqual(
      doc(p(text('F, 36, based in NYC')), h('How I spend my time')),
    )
  })

  it('takes it out when the page starts with it, or when it stands outside a paragraph', () => {
    expect(dropPinnedPhoto(doc(p(img()), p(text(LONG))), PHOTO)).toEqual(doc(p(text(LONG))))
    expect(dropPinnedPhoto(doc(p(text(LONG)), img()), PHOTO)).toEqual(doc(p(text(LONG))))
  })

  it('keeps it above a caption', () => {
    const page = doc(p(text(LONG)), p(img()), p(text('That moustache was just a phase.')))
    expect(dropPinnedPhoto(page, PHOTO)).toBe(page)
  })

  it('keeps it under a line that introduces it', () => {
    const page = doc(p(text('Since you came so far, here is how I look:')), p(img()), h('More'))
    expect(dropPinnedPhoto(page, PHOTO)).toBe(page)
  })

  it('keeps it in a paragraph with a caption of its own, not in one of running text', () => {
    const captioned = doc(p(img(), text('Carrboro, NC, last summer')), h('About'))
    expect(dropPinnedPhoto(captioned, PHOTO)).toBe(captioned)
    expect(dropPinnedPhoto(doc(p(img(), text(LONG)), h('About')), PHOTO)).toEqual(
      doc(p(text(LONG)), h('About')),
    )
  })

  it('reads a paragraph of invisible characters as empty', () => {
    const page = doc(p(img(), text('\u200b\u200b')), p(text(LONG)))
    expect(dropPinnedPhoto(page, PHOTO)).toEqual(doc(p(text(LONG))))
  })

  it('takes the first of several photos, and leaves the words that introduce the rest', () => {
    const page = doc(p(text('A few photos of me:')), p(img(), img('https://s.test/2.jpg')))
    expect(dropPinnedPhoto(page, PHOTO)).toEqual(
      doc(p(text('A few photos of me:')), p(img('https://s.test/2.jpg'))),
    )
  })

  it('takes one copy when the page shows the photo twice', () => {
    const page = doc(p(img()), p(text(LONG)), p(img()))
    expect(dropPinnedPhoto(page, PHOTO)).toEqual(doc(p(text(LONG)), p(img())))
  })

  it('leaves the page alone when the profile picture is not its first image', () => {
    const page = doc(p(img('https://s.test/other.jpg')), p(text(LONG)), p(img()))
    expect(dropPinnedPhoto(page, PHOTO)).toBe(page)
    expect(dropPinnedPhoto(page, undefined)).toBe(page)
  })

  it('leaves a photo inside a list, and a page that is nothing but the photo', () => {
    const inList = doc({type: 'bulletList', content: [{type: 'listItem', content: [p(img())]}]})
    expect(dropPinnedPhoto(inList, PHOTO)).toBe(inList)
    expect(dropPinnedPhoto(doc(p(img())), PHOTO)).toEqual(doc(p(img())))
  })
})
