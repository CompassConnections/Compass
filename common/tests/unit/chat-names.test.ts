import {getFirstName, groupChatName} from 'common/chat-message'

describe('getFirstName', () => {
  it('is the first word of the display name', () => {
    expect(getFirstName('Ana Maria Lopez')).toBe('Ana')
    expect(getFirstName('  Ben  ')).toBe('Ben')
  })

  it('keeps the word after an initial or a title', () => {
    expect(getFirstName('J. Smith')).toBe('J. Smith')
    expect(getFirstName('Dr.')).toBe('Dr.')
  })
})

describe('groupChatName', () => {
  it('names the first two members, then counts the rest', () => {
    expect(groupChatName(['Ana'])).toBe('Ana')
    expect(groupChatName(['Ana', 'Ben'])).toBe('Ana, Ben')
    expect(groupChatName(['Ana', 'Ben', 'Cy'])).toBe('Ana, Ben & 1 more')
    expect(groupChatName(['Ana', 'Ben', 'Cy', 'Di'])).toBe('Ana, Ben & 2 more')
  })
})
