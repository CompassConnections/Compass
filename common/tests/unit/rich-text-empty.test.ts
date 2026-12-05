import {isRichTextEmpty} from 'common/util/parse'

const doc = (...content: any[]) => ({type: 'doc', content})
const p = (...content: any[]) =>
  content.length ? {type: 'paragraph', content} : {type: 'paragraph'}
const text = (t: string) => ({type: 'text', text: t})

describe('isRichTextEmpty', () => {
  it('is empty with no document, or a string of spaces', () => {
    expect(isRichTextEmpty(null)).toBe(true)
    expect(isRichTextEmpty(undefined)).toBe(true)
    expect(isRichTextEmpty('')).toBe(true)
    expect(isRichTextEmpty(' \n\t ')).toBe(true)
  })

  it('is empty for a bio cleared in the editor: one empty paragraph', () => {
    expect(isRichTextEmpty({type: 'doc', content: [{type: 'paragraph'}]})).toBe(true)
    expect(isRichTextEmpty({type: 'doc'})).toBe(true)
    expect(isRichTextEmpty(doc())).toBe(true)
  })

  it('is empty with only spaces, line breaks and invisible characters', () => {
    expect(isRichTextEmpty(doc(p(text('   ')), p(), p(text('\u00a0\u200b\u200d\ufeff'))))).toBe(
      true,
    )
    expect(isRichTextEmpty(doc(p({type: 'hardBreak'}, {type: 'hardBreak'})))).toBe(true)
    expect(isRichTextEmpty(doc({type: 'horizontalRule'}))).toBe(true)
    expect(
      isRichTextEmpty(doc({type: 'bulletList', content: [{type: 'listItem', content: [p()]}]})),
    ).toBe(true)
    expect(isRichTextEmpty(doc({type: 'heading', attrs: {level: 2}}))).toBe(true)
  })

  it('is not empty with any text', () => {
    expect(isRichTextEmpty('hello')).toBe(false)
    expect(isRichTextEmpty(doc(p(), p(text(' a '))))).toBe(false)
    expect(isRichTextEmpty(doc({type: 'blockquote', content: [p(text('.'))]}))).toBe(false)
  })

  it('counts a picture, a video, an embed or a mention as content', () => {
    expect(isRichTextEmpty(doc({type: 'image', attrs: {src: 'https://x/y.png'}}))).toBe(false)
    expect(isRichTextEmpty(doc({type: 'video', attrs: {src: 'https://x/y.mp4'}}))).toBe(false)
    expect(isRichTextEmpty(doc({type: 'iframe', attrs: {src: 'https://x'}}))).toBe(false)
    expect(isRichTextEmpty(doc(p({type: 'mention', attrs: {id: '1', label: 'a'}})))).toBe(false)
  })
})
