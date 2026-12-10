import {JSONContent} from '@tiptap/core'
import {richTextToString} from 'common/util/parse'

const text = (s: string): JSONContent => ({type: 'text', text: s})
const p = (...content: (string | JSONContent)[]): JSONContent => ({
  type: 'paragraph',
  content: content.map((c) => (typeof c === 'string' ? text(c) : c)),
})
const doc = (...content: JSONContent[]): JSONContent => ({type: 'doc', content})
const quote = (...content: JSONContent[]): JSONContent => ({type: 'blockquote', content})
const item = (...content: JSONContent[]): JSONContent => ({type: 'listItem', content})
const bullets = (...content: JSONContent[]): JSONContent => ({type: 'bulletList', content})
const numbers = (...content: JSONContent[]): JSONContent => ({type: 'orderedList', content})

describe('richTextToString', () => {
  it('puts paragraphs a blank line apart', () => {
    expect(richTextToString(doc(p('One'), p('Two')))).toBe('One\n\nTwo')
  })

  // A reply that quotes what it answers, the way the conversation page's "quote" writes it. Each
  // quote used to come out unmarked and followed by four line breaks.
  it('marks a quote and leaves one blank line after it', () => {
    const message = doc(
      quote(p('Would you post it in the forum?')),
      p('Yay, sure!'),
      quote(p('Do you know any online group?')),
      p('Only the subreddit.'),
    )
    expect(richTextToString(message)).toBe(
      '“Would you post it in the forum?”\n\nYay, sure!\n\n“Do you know any online group?”\n\nOnly the subreddit.',
    )
  })

  it('still tells the quote from the answer once the text is folded onto one line', () => {
    const message = doc(quote(p('Shall we?')), p('Yes.'))
    expect(richTextToString(message).replace(/\s+/g, ' ')).toBe('“Shall we?” Yes.')
  })

  it('keeps the paragraphs of one quote inside the same marks', () => {
    expect(richTextToString(doc(quote(p('One'), p('Two'))))).toBe('“One\nTwo”')
  })

  it('writes one bullet per item of a list', () => {
    const message = doc(p('I like:'), bullets(item(p('hiking')), item(p('cooking'))), p('You?'))
    expect(richTextToString(message)).toBe('I like:\n\n• hiking\n• cooking\n\nYou?')
  })

  it('numbers a numbered list from where it starts', () => {
    expect(richTextToString(doc(numbers(item(p('first')), item(p('second')))))).toBe(
      '1. first\n2. second',
    )
    const fromThree = {...numbers(item(p('third')), item(p('fourth'))), attrs: {start: 3}}
    expect(richTextToString(doc(fromThree))).toBe('3. third\n4. fourth')
  })

  it('indents a list inside an item under it', () => {
    const message = doc(bullets(item(p('fruit'), bullets(item(p('apple')), item(p('pear'))))))
    expect(richTextToString(message)).toBe('• fruit\n  • apple\n  • pear')
  })

  it('indents the second line of an item under the first', () => {
    const message = doc(bullets(item(p('one', {type: 'hardBreak'}, 'more'))))
    expect(richTextToString(message)).toBe('• one\n  more')
  })

  it('leaves out blank paragraphs, empty items and rules', () => {
    const message = doc(
      p('One'),
      {type: 'paragraph'},
      {type: 'horizontalRule'},
      bullets(item({type: 'paragraph'}), item(p('kept'))),
      p('Two'),
    )
    expect(richTextToString(message)).toBe('One\n\n• kept\n\nTwo')
  })

  it('is empty for a document with nothing to read', () => {
    expect(richTextToString(doc({type: 'paragraph'}, quote({type: 'paragraph'})))).toBe('')
    expect(richTextToString(undefined)).toBe('')
  })

  it('keeps a line break inside a paragraph, a mention and a picture', () => {
    const message = doc(
      p('Hi ', {type: 'mention', attrs: {id: 'u1', label: 'eve'}}, {type: 'hardBreak'}, 'there'),
      {type: 'image', attrs: {src: 'https://example.com/a.png'}},
    )
    expect(richTextToString(message)).toBe('Hi @eve\nthere\n\n📷 Photo')
  })

  it('writes a table one row per line', () => {
    const cell = (s: string): JSONContent => ({type: 'tableCell', content: [p(s)]})
    const row = (...cells: JSONContent[]): JSONContent => ({type: 'tableRow', content: cells})
    const table: JSONContent = {
      type: 'table',
      content: [row(cell('a'), cell('b')), row(cell('c'), cell('d'))],
    }
    expect(richTextToString(doc(table))).toBe('a | b\nc | d')
  })
})
