import {canOfferDecline, closedBy, isClosedInboxRow} from 'web/lib/closed-conversations'

// docs/closed-conversations.md: which list a conversation is in, and when the kind decline is offered.

describe('closedBy', () => {
  it('reads "left" as closed only in a 1:1 conversation', () => {
    expect(closedBy({memberIds: ['b'], leftMemberIds: [], myStatus: 'left'})).toBe('me')
    expect(closedBy({memberIds: [], leftMemberIds: ['b'], myStatus: 'joined'})).toBe('other')
    expect(closedBy({memberIds: [], leftMemberIds: ['b'], myStatus: 'left'})).toBe('both')
    expect(closedBy({memberIds: ['b'], leftMemberIds: [], myStatus: 'proposed'})).toBe('none')
    // A group: someone left the chat, nobody closed anything.
    expect(closedBy({memberIds: ['b'], leftMemberIds: ['c'], myStatus: 'joined'})).toBe('none')
    // An API from before closed conversations sends no status of the caller's own.
    expect(closedBy({memberIds: ['b'], leftMemberIds: [], myStatus: undefined})).toBe('none')
  })
})

describe('isClosedInboxRow', () => {
  const at = (iso: string) => new Date(iso)

  it('puts a conversation the member closed under Closed at once', () => {
    expect(
      isClosedInboxRow({closed: 'me', lastOtherMessageTime: null, lastSeenTime: undefined}),
    ).toBe(true)
    expect(
      isClosedInboxRow({
        closed: 'both',
        lastOtherMessageTime: '2026-12-02T10:00:00Z',
        lastSeenTime: undefined,
      }),
    ).toBe(true)
  })

  it('keeps one the other member closed in the main list until it is read', () => {
    const decline = '2026-12-02T10:00:00Z'
    expect(
      isClosedInboxRow({closed: 'other', lastOtherMessageTime: decline, lastSeenTime: undefined}),
    ).toBe(false)
    expect(
      isClosedInboxRow({
        closed: 'other',
        lastOtherMessageTime: decline,
        lastSeenTime: at('2026-12-02T09:00:00Z'),
      }),
    ).toBe(false)
    expect(
      isClosedInboxRow({
        closed: 'other',
        lastOtherMessageTime: decline,
        lastSeenTime: at('2026-12-02T10:05:00Z'),
      }),
    ).toBe(true)
  })

  it('moves one closed without a word straight to Closed: there is nothing to read', () => {
    expect(
      isClosedInboxRow({closed: 'other', lastOtherMessageTime: null, lastSeenTime: undefined}),
    ).toBe(true)
  })

  it('leaves open conversations alone', () => {
    expect(
      isClosedInboxRow({closed: 'none', lastOtherMessageTime: null, lastSeenTime: undefined}),
    ).toBe(false)
  })
})

describe('canOfferDecline', () => {
  const base = {
    closed: 'none' as const,
    isOneOnOne: true,
    myId: 'me',
    firstMessageUserId: 'other',
    hasWritten: false,
    composerReplaced: false,
  }

  it('offers it under a first message the member has not answered', () => {
    expect(canOfferDecline(base)).toBe(true)
  })

  it.each([
    ['a group', {isOneOnOne: false}],
    ['a conversation the member opened', {firstMessageUserId: 'me'}],
    ['an empty conversation', {firstMessageUserId: null}],
    ['one the member has answered', {hasWritten: true}],
    ['one the member closed', {closed: 'me' as const}],
    ['one the other member closed', {closed: 'other' as const}],
    ['one where a block or a ban replaced the composer', {composerReplaced: true}],
  ])('not in %s', (_name, overrides) => {
    expect(canOfferDecline({...base, ...overrides})).toBe(false)
  })
})
