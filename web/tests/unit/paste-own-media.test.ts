import {getSchema} from '@tiptap/core'
import {Slice} from '@tiptap/pm/model'
import {extensions} from 'common/util/parse'
import {dropForeignMedia} from 'web/components/editor/paste-own-media'

const schema = getSchema(extensions)

const OURS =
  'https://firebasestorage.googleapis.com/v0/b/compass-130ba.firebasestorage.app/o/user-images%2Fuid%2Fa.jpg?alt=media'
const THEIRS = 'https://attacker.example/pixel.png'

/** A slice built from JSONContent, the way the clipboard parser hands one to `transformPasted`. */
const slice = (content: any[], openStart = 0, openEnd = 0) =>
  new Slice(schema.nodeFromJSON({type: 'doc', content}).content, openStart, openEnd)

const json = (result: Slice) => schema.topNodeType.create(null, result.content).toJSON()

const p = (text: string) => ({type: 'paragraph', content: [{type: 'text', text}]})
const img = (src: string) => ({type: 'image', attrs: {src, alt: null, title: null}})

describe('dropForeignMedia', () => {
  it('leaves a paste without pictures alone', () => {
    const original = slice([p('one'), p('two')], 1, 1)
    expect(dropForeignMedia(original)).toBe(original)
  })

  it('leaves a picture we host alone', () => {
    const original = slice([p('one'), img(OURS)])
    expect(dropForeignMedia(original)).toBe(original)
  })

  it('takes out a picture copied with the text of another page, and keeps the text', () => {
    const result = dropForeignMedia(slice([p('one'), img(THEIRS), p('two'), img(OURS)]))
    expect(json(result).content).toEqual([p('one'), p('two'), img(OURS)])
  })

  it('takes out a video hosted elsewhere', () => {
    const result = dropForeignMedia(
      slice([p('one'), {type: 'video', attrs: {src: 'https://attacker.example/v.mp4'}}]),
    )
    expect(json(result).content).toEqual([p('one')])
  })

  it('finds a picture inside a quote, and leaves the quote valid', () => {
    const quote = (...content: any[]) => ({type: 'blockquote', content})
    const result = dropForeignMedia(slice([quote(p('said'), img(THEIRS)), quote(img(THEIRS))]))
    expect(json(result).content).toEqual([quote(p('said')), quote({type: 'paragraph'})])
    // Every node still fits the schema: an invalid one makes the editor refuse the whole paste.
    result.content.forEach((node) => expect(() => node.check()).not.toThrow())
  })

  it('gives back an empty slice when the paste was nothing but such pictures', () => {
    expect(dropForeignMedia(slice([img(THEIRS), img(THEIRS)]))).toBe(Slice.empty)
  })

  it('keeps the open ends of a paste that starts and ends in text', () => {
    const result = dropForeignMedia(slice([p('one'), img(THEIRS), p('two')], 1, 1))
    expect(result.openStart).toBe(1)
    expect(result.openEnd).toBe(1)
  })

  it('closes an end that the cut left on a picture', () => {
    // "two" is gone from the end: what is left ends on a leaf, which has no depth to leave open.
    const result = dropForeignMedia(slice([p('one'), img(THEIRS), img(OURS)], 1, 0))
    expect(result.openStart).toBe(1)
    expect(result.openEnd).toBe(0)
    expect(json(result).content).toEqual([p('one'), img(OURS)])
  })
})
