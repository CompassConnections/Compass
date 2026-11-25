import {parseReleaseNotes, stripHtmlComments} from 'web/lib/util/release-notes'

describe('stripHtmlComments', () => {
  it('removes the store release notes block', () => {
    const body = [
      '- A fix',
      '',
      '<!-- Store release notes. Play: paste the tagged block whole.',
      '<en-US>',
      '• Choose who sees each part of your profile',
      '</en-US>',
      '-->',
    ].join('\n')
    expect(stripHtmlComments(body)).toBe('- A fix')
  })

  it('removes several comments and keeps the text between them', () => {
    expect(stripHtmlComments('a <!-- x --> b\n\n<!-- y -->\n\nc')).toBe('a  b\n\nc')
  })

  it('drops an unterminated comment to the end', () => {
    expect(stripHtmlComments('kept\n<!-- never closed')).toBe('kept')
  })

  it('leaves text without comments alone', () => {
    expect(stripHtmlComments('## Title\n\n- item')).toBe('## Title\n\n- item')
  })
})

describe('parseReleaseNotes', () => {
  const full = [
    '**Choose who sees each part of your profile**',
    '',
    '- **Circles.** Add the people you trust',
    '',
    '<!--more-->',
    '',
    '### Fixes',
    '',
    '- A fix',
    '',
    '<!--tech-->',
    '',
    '### Backend',
    '',
    '- A table',
    '',
    '<!-- Store release notes -->',
  ].join('\n')

  it('splits a body into title, highlights, more and technical', () => {
    expect(parseReleaseNotes(full)).toEqual({
      title: 'Choose who sees each part of your profile',
      highlights: '- **Circles.** Add the people you trust',
      more: '### Fixes\n\n- A fix',
      technical: '### Backend\n\n- A table',
    })
  })

  it('treats the whole summary as highlights when there is no more marker', () => {
    expect(parseReleaseNotes('- One\n- Two\n\n<!--tech-->\n\n- Internal')).toEqual({
      title: null,
      highlights: '- One\n- Two',
      more: null,
      technical: '- Internal',
    })
  })

  it('renders an old release as-is', () => {
    expect(parseReleaseNotes('## What changed\n\n- Something')).toEqual({
      title: null,
      highlights: '## What changed\n\n- Something',
      more: null,
      technical: null,
    })
  })

  it('does not take a bold lead-in of a paragraph for a title', () => {
    expect(parseReleaseNotes('**Note:** this release is small').title).toBeNull()
  })
})
