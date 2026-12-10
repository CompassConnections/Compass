import {JSONContent} from '@tiptap/core'

import {jsonToMarkdown} from '../../src/md'

const text = (s: string, ...marks: string[]): JSONContent => ({
  type: 'text',
  text: s,
  ...(marks.length ? {marks: marks.map((type) => ({type}))} : {}),
})
const p = (...content: (string | JSONContent)[]): JSONContent => ({
  type: 'paragraph',
  content: content.map((c) => (typeof c === 'string' ? text(c) : c)),
})
const doc = (...content: JSONContent[]): JSONContent => ({type: 'doc', content})
const quote = (...content: JSONContent[]): JSONContent => ({type: 'blockquote', content})
const item = (...content: JSONContent[]): JSONContent => ({type: 'listItem', content})
const bullets = (...content: JSONContent[]): JSONContent => ({type: 'bulletList', content})
const numbers = (...content: JSONContent[]): JSONContent => ({type: 'orderedList', content})

describe('JSON to Markdown', () => {
  it('', () => {
    expect(jsonToMarkdown({})).toBe('')
  })

  it('puts paragraphs a blank line apart', () => {
    expect(jsonToMarkdown(doc(p('One'), p('Two')))).toBe('One\n\nTwo')
  })

  it('starts every line of a quote with "> ", and the text after it on a new block', () => {
    expect(jsonToMarkdown(doc(quote(p('Asked')), p('Answered')))).toBe('> Asked\n\nAnswered')
    // Discord ends a quote at the first line that does not start with "> ".
    expect(jsonToMarkdown(doc(quote(p('One'), p('Two'))))).toBe('> One\n> \n> Two')
  })

  it('writes one line per item of a list', () => {
    expect(jsonToMarkdown(doc(p('I like:'), bullets(item(p('hiking')), item(p('cooking')))))).toBe(
      'I like:\n\n- hiking\n- cooking',
    )
  })

  it('numbers a numbered list', () => {
    expect(jsonToMarkdown(doc(numbers(item(p('first')), item(p('second')))))).toBe(
      '1. first\n2. second',
    )
  })

  it('indents a list inside an item under it', () => {
    const nested = doc(bullets(item(p('fruit'), numbers(item(p('apple')), item(p('pear'))))))
    expect(jsonToMarkdown(nested)).toBe('- fruit\n  1. apple\n  2. pear')
  })

  it('leaves out blank paragraphs and empty items', () => {
    const message = doc(p('One'), {type: 'paragraph'}, bullets(item({type: 'paragraph'})), p('Two'))
    expect(jsonToMarkdown(message)).toBe('One\n\nTwo')
  })

  it('writes the marks around the words, not the spaces beside them', () => {
    expect(
      jsonToMarkdown(doc(p('a ', text('bold ', 'bold'), text('both', 'bold', 'italic')))),
    ).toBe('a **bold** ***both***')
    const link: JSONContent = {
      type: 'text',
      text: 'here',
      marks: [{type: 'link', attrs: {href: 'https://example.com'}}],
    }
    expect(jsonToMarkdown(doc(p('See ', link)))).toBe('See [here](https://example.com)')
  })

  it('keeps headings, rules, code blocks, line breaks and mentions', () => {
    const message = doc(
      {type: 'heading', attrs: {level: 2}, content: [text('Title')]},
      p('one', {type: 'hardBreak'}, 'two ', {type: 'mention', attrs: {id: 'u1', label: 'eve'}}),
      {type: 'horizontalRule'},
      {type: 'codeBlock', content: [text('x = 1')]},
    )
    expect(jsonToMarkdown(message)).toBe('## Title\n\none  \ntwo @eve\n\n---\n\n```\nx = 1\n```')
  })
})
