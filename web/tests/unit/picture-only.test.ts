import type {JSONContent} from '@tiptap/core'
import {isBlankParagraph, mediaOnlyNodes, splitEdgeMedia} from 'web/components/chat/picture-only'

const img = (src: string): JSONContent => ({type: 'image', attrs: {src}})
const text = (t: string): JSONContent => ({type: 'paragraph', content: [{type: 'text', text: t}]})
const doc = (...content: JSONContent[]): JSONContent => ({type: 'doc', content})

describe('mediaOnlyNodes', () => {
  it('returns the picture of a message that is one picture', () => {
    expect(mediaOnlyNodes(doc(img('a.jpg')))).toEqual([img('a.jpg')])
  })

  it('does not count a trailing empty paragraph as text', () => {
    expect(mediaOnlyNodes(doc(img('a.jpg'), {type: 'paragraph'}))).toEqual([img('a.jpg')])
    expect(mediaOnlyNodes(doc(img('a.jpg'), {type: 'paragraph', content: []}))).toEqual([
      img('a.jpg'),
    ])
  })

  it('does not count a paragraph of spaces and line breaks as text', () => {
    const blank = {type: 'paragraph', content: [{type: 'hardBreak'}, {type: 'text', text: '  '}]}
    expect(mediaOnlyNodes(doc(img('a.jpg'), blank))).toEqual([img('a.jpg')])
  })

  it('returns every picture, in order, of a message of several pictures', () => {
    expect(mediaOnlyNodes(doc(img('a.jpg'), img('b.jpg'), img('c.jpg')))).toEqual([
      img('a.jpg'),
      img('b.jpg'),
      img('c.jpg'),
    ])
  })

  it('keeps the bubble for a picture with text, even one word', () => {
    expect(mediaOnlyNodes(doc(img('a.jpg'), text('Look')))).toBeNull()
    expect(mediaOnlyNodes(doc(text('Look'), img('a.jpg')))).toBeNull()
  })

  it('keeps the bubble for text only', () => {
    expect(mediaOnlyNodes(doc(text('Hello')))).toBeNull()
  })

  it('returns a video that is the whole message, and videos among pictures in order', () => {
    const video = {type: 'video', attrs: {src: 'v.mp4'}}
    expect(mediaOnlyNodes(doc(video))).toEqual([video])
    // An upload leaves an empty paragraph after each video.
    expect(mediaOnlyNodes(doc(video, {type: 'paragraph'}, img('a.jpg')))).toEqual([
      video,
      img('a.jpg'),
    ])
  })

  it('keeps the bubble for a video with text', () => {
    const video = {type: 'video', attrs: {src: 'v.mp4'}}
    expect(mediaOnlyNodes(doc(video, text('Watch this')))).toBeNull()
  })

  it('is null for empty content', () => {
    expect(mediaOnlyNodes(doc())).toBeNull()
    expect(mediaOnlyNodes(doc({type: 'paragraph'}))).toBeNull()
    expect(mediaOnlyNodes({type: 'doc'})).toBeNull()
    expect(mediaOnlyNodes(undefined)).toBeNull()
    expect(mediaOnlyNodes('')).toBeNull()
  })

  it('is null for a message stored as a plain string', () => {
    expect(mediaOnlyNodes('hello')).toBeNull()
  })
})

describe('isBlankParagraph', () => {
  it('is false for a paragraph with text, and for anything not a paragraph', () => {
    expect(isBlankParagraph(text('x'))).toBe(false)
    expect(isBlankParagraph(img('a.jpg'))).toBe(false)
  })
})

describe('splitEdgeMedia', () => {
  const video: JSONContent = {type: 'video', attrs: {src: 'v.mp4'}}
  const blank: JSONContent = {type: 'paragraph'}

  it('puts a picture after text under the bubble', () => {
    expect(splitEdgeMedia(doc(text('Look'), img('a.jpg')))).toEqual({
      before: [],
      text: doc(text('Look')),
      after: [img('a.jpg')],
    })
  })

  it('puts a picture before text above the bubble', () => {
    expect(splitEdgeMedia(doc(img('a.jpg'), text('Look')))).toEqual({
      before: [img('a.jpg')],
      text: doc(text('Look')),
      after: [],
    })
  })

  it('takes every media at the end, in order, and drops the blank paragraphs among them', () => {
    expect(
      splitEdgeMedia(
        doc(text('Look'), img('a.jpg'), blank, video, blank, img('b.jpg'), blank, blank),
      ),
    ).toEqual({before: [], text: doc(text('Look')), after: [img('a.jpg'), video, img('b.jpg')]})
  })

  it('takes every media at the start, in order, and drops the blank paragraphs among them', () => {
    expect(
      splitEdgeMedia(doc(blank, img('a.jpg'), blank, video, blank, img('b.jpg'), text('Look'))),
    ).toEqual({before: [img('a.jpg'), video, img('b.jpg')], text: doc(text('Look')), after: []})
  })

  it('takes a video at the end, and one at the start', () => {
    expect(splitEdgeMedia(doc(text('Watch this'), video, blank))).toEqual({
      before: [],
      text: doc(text('Watch this')),
      after: [video],
    })
    // An upload leaves an empty paragraph after each video.
    expect(splitEdgeMedia(doc(video, blank, text('Watch this')))).toEqual({
      before: [video],
      text: doc(text('Watch this')),
      after: [],
    })
  })

  it('trims the blank paragraphs at both ends of the text', () => {
    const spaces = {type: 'paragraph', content: [{type: 'hardBreak'}, {type: 'text', text: ' '}]}
    expect(splitEdgeMedia(doc(text('One'), text('Two'), blank, spaces, img('a.jpg')))).toEqual({
      before: [],
      text: doc(text('One'), text('Two')),
      after: [img('a.jpg')],
    })
    expect(
      splitEdgeMedia(doc(img('a.jpg'), blank, spaces, text('One'), blank, text('Two'))),
    ).toEqual({before: [img('a.jpg')], text: doc(text('One'), blank, text('Two')), after: []})
  })

  it('cuts the media at both ends of one message', () => {
    expect(splitEdgeMedia(doc(img('a.jpg'), text('Look'), img('b.jpg'), img('c.jpg')))).toEqual({
      before: [img('a.jpg')],
      text: doc(text('Look')),
      after: [img('b.jpg'), img('c.jpg')],
    })
  })

  it('keeps media in the middle of the text in the bubble, and only cuts what is outside the text', () => {
    expect(splitEdgeMedia(doc(text('Before'), img('a.jpg'), text('After')))).toBeNull()
    expect(
      splitEdgeMedia(doc(img('z.jpg'), text('Before'), img('a.jpg'), text('After'), img('b.jpg'))),
    ).toEqual({
      before: [img('z.jpg')],
      text: doc(text('Before'), img('a.jpg'), text('After')),
      after: [img('b.jpg')],
    })
  })

  it('leaves a message of media only to mediaOnlyNodes', () => {
    const content = doc(img('a.jpg'), blank, video)
    expect(splitEdgeMedia(content)).toBeNull()
    expect(mediaOnlyNodes(content)).toEqual([img('a.jpg'), video])
  })

  it('does not cut text alone', () => {
    expect(splitEdgeMedia(doc(text('Hello'), blank))).toBeNull()
    expect(splitEdgeMedia(doc(blank, text('Hello')))).toBeNull()
  })

  it('is null for a plain string and for empty content', () => {
    expect(splitEdgeMedia('hello')).toBeNull()
    expect(splitEdgeMedia('')).toBeNull()
    expect(splitEdgeMedia(undefined)).toBeNull()
    expect(splitEdgeMedia(null)).toBeNull()
    expect(splitEdgeMedia({type: 'doc'})).toBeNull()
    expect(splitEdgeMedia(doc())).toBeNull()
    expect(splitEdgeMedia(doc(blank))).toBeNull()
  })

  it('keeps the document wrapper of the content', () => {
    const content = {type: 'doc', attrs: {x: 1}, content: [img('a.jpg'), text('Hi'), img('b.jpg')]}
    expect(splitEdgeMedia(content)?.text).toEqual({
      type: 'doc',
      attrs: {x: 1},
      content: [text('Hi')],
    })
  })
})
