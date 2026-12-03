import type {JSONContent} from '@tiptap/core'
import {
  isBlankParagraph,
  mediaOnlyNodes,
  splitTrailingMedia,
} from 'web/components/chat/picture-only'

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

describe('splitTrailingMedia', () => {
  const video: JSONContent = {type: 'video', attrs: {src: 'v.mp4'}}
  const blank: JSONContent = {type: 'paragraph'}

  it('puts a picture after text under the bubble', () => {
    expect(splitTrailingMedia(doc(text('Look'), img('a.jpg')))).toEqual({
      text: doc(text('Look')),
      media: [img('a.jpg')],
    })
  })

  it('takes every media at the end, in order, and drops the blank paragraphs among them', () => {
    expect(
      splitTrailingMedia(
        doc(text('Look'), img('a.jpg'), blank, video, blank, img('b.jpg'), blank, blank),
      ),
    ).toEqual({text: doc(text('Look')), media: [img('a.jpg'), video, img('b.jpg')]})
  })

  it('takes a video at the end', () => {
    expect(splitTrailingMedia(doc(text('Watch this'), video, blank))).toEqual({
      text: doc(text('Watch this')),
      media: [video],
    })
  })

  it('trims the blank paragraphs at the end of the text', () => {
    const spaces = {type: 'paragraph', content: [{type: 'hardBreak'}, {type: 'text', text: ' '}]}
    expect(splitTrailingMedia(doc(text('One'), text('Two'), blank, spaces, img('a.jpg')))).toEqual({
      text: doc(text('One'), text('Two')),
      media: [img('a.jpg')],
    })
  })

  it('keeps media in the middle of the text in the bubble, and only cuts what follows the last text', () => {
    expect(splitTrailingMedia(doc(text('Before'), img('a.jpg'), text('After')))).toBeNull()
    expect(
      splitTrailingMedia(doc(text('Before'), img('a.jpg'), text('After'), img('b.jpg'))),
    ).toEqual({text: doc(text('Before'), img('a.jpg'), text('After')), media: [img('b.jpg')]})
  })

  it('does not cut a picture followed by text', () => {
    expect(splitTrailingMedia(doc(img('a.jpg'), text('Look')))).toBeNull()
  })

  it('leaves a message of media only to mediaOnlyNodes', () => {
    const content = doc(img('a.jpg'), blank, video)
    expect(splitTrailingMedia(content)).toBeNull()
    expect(mediaOnlyNodes(content)).toEqual([img('a.jpg'), video])
  })

  it('does not cut text alone', () => {
    expect(splitTrailingMedia(doc(text('Hello'), blank))).toBeNull()
  })

  it('is null for a plain string and for empty content', () => {
    expect(splitTrailingMedia('hello')).toBeNull()
    expect(splitTrailingMedia('')).toBeNull()
    expect(splitTrailingMedia(undefined)).toBeNull()
    expect(splitTrailingMedia(null)).toBeNull()
    expect(splitTrailingMedia({type: 'doc'})).toBeNull()
    expect(splitTrailingMedia(doc())).toBeNull()
    expect(splitTrailingMedia(doc(blank))).toBeNull()
  })

  it('keeps the document wrapper of the content', () => {
    const content = {type: 'doc', attrs: {x: 1}, content: [text('Hi'), img('a.jpg')]}
    expect(splitTrailingMedia(content)?.text).toEqual({
      type: 'doc',
      attrs: {x: 1},
      content: [text('Hi')],
    })
  })
})
