import type {JSONContent} from '@tiptap/core'
import {API} from 'common/api/schema'
import {contentSchema, profileSchema} from 'common/api/zod-types'
import {isForeignMedia, isOwnMediaSrc, stripForeignMedia} from 'common/util/rich-text-media'

const OURS =
  'https://firebasestorage.googleapis.com/v0/b/compass-130ba.firebasestorage.app/o/user-images%2Fuid%2Fa.jpg?alt=media&token=x'
const OURS_DEV =
  'https://firebasestorage.googleapis.com/v0/b/compass-57c3c.firebasestorage.app/o/user-images%2Fuid%2Fclip.mp4?alt=media'
const SITE_IMAGE = '/images/showcase/alexmorel-1.jpg'
const THEIRS = 'https://attacker.example/pixel.png?to=reader'
const THEIR_BUCKET = 'https://firebasestorage.googleapis.com/v0/b/attacker-bucket/o/a.jpg?alt=media'
const DATA_URL = 'data:image/png;base64,iVBORw0KGgo='

const img = (src?: unknown, attrs: object = {}): JSONContent => ({
  type: 'image',
  attrs: {...(src === undefined ? {} : {src}), ...attrs},
})
const video = (src?: unknown): JSONContent => ({type: 'video', attrs: {src}})
const p = (...content: JSONContent[]): JSONContent => ({type: 'paragraph', content})
const text = (words: string): JSONContent => ({type: 'text', text: words})
const doc = (...content: JSONContent[]): JSONContent => ({type: 'doc', content})

describe('isOwnMediaSrc', () => {
  it.each([OURS, OURS_DEV, SITE_IMAGE, 'https://www.compassmeet.com/images/default-avatar.png'])(
    'accepts a file we host: %s',
    (src) => {
      expect(isOwnMediaSrc(src)).toBe(true)
    },
  )

  it.each([THEIRS, THEIR_BUCKET, DATA_URL, '', null, undefined, 42, {href: OURS}, [OURS]])(
    'refuses %p',
    (src) => {
      expect(isOwnMediaSrc(src)).toBe(false)
    },
  )
})

describe('isForeignMedia', () => {
  it('is about pictures and videos only', () => {
    expect(isForeignMedia(img(THEIRS))).toBe(true)
    expect(isForeignMedia(video(THEIRS))).toBe(true)
    expect(isForeignMedia(img(OURS))).toBe(false)
    expect(isForeignMedia(video(OURS_DEV))).toBe(false)
    // An embed is stored and not drawn; a link is followed only by a click.
    expect(isForeignMedia({type: 'iframe', attrs: {src: THEIRS}})).toBe(false)
    expect(
      isForeignMedia({type: 'text', text: 'x', marks: [{type: 'link', attrs: {href: THEIRS}}]}),
    ).toBe(false)
  })
})

describe('stripForeignMedia', () => {
  it('takes out a picture hosted elsewhere and keeps the rest', () => {
    expect(stripForeignMedia(doc(p(text('hello')), img(THEIRS), p(text('bye'))))).toEqual(
      doc(p(text('hello')), p(text('bye'))),
    )
  })

  it('takes out a video hosted elsewhere', () => {
    expect(
      stripForeignMedia(doc(p(text('watch')), video('https://attacker.example/v.mp4'))),
    ).toEqual(doc(p(text('watch'))))
  })

  it('keeps the pictures and videos of our own buckets, prod and dev', () => {
    const own = doc(p(text('hello')), img(OURS, {alt: 'me', title: 'a walk'}), video(OURS_DEV))
    // The same object: nothing to take out, so nothing is copied.
    expect(stripForeignMedia(own)).toBe(own)
  })

  it('keeps a static image of our own site', () => {
    const own = doc(img(SITE_IMAGE), img('https://www.compassmeet.com/images/default-avatar.png'))
    expect(stripForeignMedia(own)).toBe(own)
  })

  it("takes out a picture in somebody else's bucket on a Google host", () => {
    expect(
      stripForeignMedia(
        doc(
          img(THEIR_BUCKET),
          img('https://storage.googleapis.com/attacker-bucket/a.jpg'),
          img(OURS),
        ),
      ),
    ).toEqual(doc(img(OURS)))
  })

  it('takes out any other address of our own site, which could redirect elsewhere', () => {
    expect(
      stripForeignMedia(doc(img('https://www.compassmeet.com/api/og?url=x'), img(OURS))),
    ).toEqual(doc(img(OURS)))
  })

  it('takes out a data URL', () => {
    expect(stripForeignMedia(doc(p(text('hi')), img(DATA_URL)))).toEqual(doc(p(text('hi'))))
  })

  it('takes out a picture with no src, or one that is not a string', () => {
    expect(
      stripForeignMedia(
        doc(p(text('hi')), img(), {type: 'image'}, img(null), img(['x']), video(undefined)),
      ),
    ).toEqual(doc(p(text('hi'))))
  })

  it('finds them at any depth', () => {
    const nested = doc({
      type: 'bulletList',
      content: [
        {type: 'listItem', content: [p(text('one')), img(THEIRS), img(OURS)]},
        {
          type: 'listItem',
          content: [p(text('two')), {type: 'blockquote', content: [video(THEIRS)]}],
        },
      ],
    })
    expect(stripForeignMedia(nested)).toEqual(
      doc({
        type: 'bulletList',
        content: [
          {type: 'listItem', content: [p(text('one')), img(OURS)]},
          {type: 'listItem', content: [p(text('two'))]},
        ],
      }),
    )
  })

  it('takes out the block that held nothing else, and keeps one that was already empty', () => {
    expect(stripForeignMedia(doc(p(text('hi')), p(img(THEIRS)), p(), p(text('bye'))))).toEqual(
      doc(p(text('hi')), p(), p(text('bye'))),
    )
  })

  it('keeps an emptied table cell, so the columns stay in place', () => {
    const cell = (...content: JSONContent[]): JSONContent => ({type: 'tableCell', content})
    const table = (...cells: JSONContent[]) =>
      doc({type: 'table', content: [{type: 'tableRow', content: cells}]})
    expect(stripForeignMedia(table(cell(img(THEIRS)), cell(p(text('b')))))).toEqual(
      table(cell(), cell(p(text('b')))),
    )
  })

  it('leaves an empty document when it was nothing but foreign media', () => {
    expect(stripForeignMedia(doc(img(THEIRS), video(THEIRS)))).toEqual(doc())
    // A "document" that is itself a picture.
    expect(stripForeignMedia(img(THEIRS))).toEqual(doc())
  })

  it('does not change the document it is given', () => {
    const original = doc(p(text('hi')), img(THEIRS))
    const copy = JSON.parse(JSON.stringify(original))
    stripForeignMedia(original)
    expect(original).toEqual(copy)
  })

  it('returns old string content and an absent document as they are', () => {
    expect(stripForeignMedia('an old message')).toBe('an old message')
    expect(stripForeignMedia(null)).toBeNull()
    expect(stripForeignMedia(undefined)).toBeUndefined()
  })

  it('reads through nodes that are not objects', () => {
    const odd = {type: 'doc', content: [null, 'x', img(THEIRS), p(text('hi'))]} as any
    expect(stripForeignMedia(odd)).toEqual({type: 'doc', content: [null, 'x', p(text('hi'))]})
  })
})

describe('contentSchema', () => {
  it('takes the media hosted elsewhere out of what it parses, without an error', () => {
    const result = contentSchema.safeParse(doc(p(text('hello')), img(THEIRS), img(OURS)))
    expect(result.success).toBe(true)
    expect(result.data).toEqual(doc(p(text('hello')), img(OURS)))
  })

  it('still refuses what is not rich text', () => {
    expect(contentSchema.safeParse('a string').success).toBe(false)
    expect(contentSchema.safeParse({type: 'doc', content: 'nope'}).success).toBe(false)
  })

  it('strips the content of a private message, whatever else the props hold', () => {
    const props = API['create-private-user-message'].props.parse({
      channelId: 12,
      content: doc(p(text('Read this')), img(THEIRS), video(THEIRS), img(OURS)),
    })
    expect(props.channelId).toBe(12)
    expect(props.content).toEqual(doc(p(text('Read this')), img(OURS)))
  })

  it.each([
    'edit-message',
    'create-comment',
    'create-forum-thread',
    'create-forum-reply',
    'edit-forum-thread',
    'edit-forum-reply',
    'create-vote-comment',
    'edit-vote-comment',
    'decline-first-message',
    'contact',
  ] as const)('strips the content of %s', (endpoint) => {
    const shape = (API[endpoint].props as any).shape
    expect(shape.content.parse(doc(p(text('x')), img(THEIRS)))).toEqual(doc(p(text('x'))))
  })

  it('strips the description of a proposal', () => {
    for (const endpoint of ['create-vote', 'edit-vote'] as const) {
      const shape = (API[endpoint].props as any).shape
      expect(shape.description.parse(doc(p(text('x')), img(THEIRS)))).toEqual(doc(p(text('x'))))
    }
  })

  it('strips a bio, and leaves a null one alone', () => {
    const parsed = profileSchema
      .partial()
      .parse({bio: doc(p(text('About me')), img(THEIRS), img(OURS))})
    expect(parsed.bio).toEqual(doc(p(text('About me')), img(OURS)))
    expect(profileSchema.partial().parse({bio: null}).bio).toBeNull()
  })
})
