import type {JSONContent} from '@tiptap/core'
import {isBlankParagraph, mediaOnlyNodes} from 'web/components/chat/picture-only'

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
