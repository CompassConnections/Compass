import {stripHtmlComments} from 'web/lib/util/release-notes'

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
