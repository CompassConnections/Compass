import {ENV_CONFIG} from 'common/envs/constants'
import {WAITING_ANSWER_MAX_DAYS} from 'common/waiting-answers'
import {
  canOfferDecline,
  closedBy,
  isClosedInboxRow,
  isWaitingForAnswer,
} from 'web/lib/closed-conversations'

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

  // An admin's first message is answered or left alone, and closed from the menu like any other.
  it('not under a first message from an admin', () => {
    expect(canOfferDecline({...base, firstMessageUserId: ENV_CONFIG.adminIds[0]})).toBe(false)
  })
})

// docs/waiting-answers.md: the "Waiting for your answer" group of the inbox and the mark on the icon.
describe('isWaitingForAnswer', () => {
  const now = Date.UTC(2026, 11, 8, 12)
  const daysAgo = (days: number) => new Date(now - days * 24 * 60 * 60 * 1000).toISOString()
  const waiting = (props: Partial<Parameters<typeof isWaitingForAnswer>[0]> = {}) =>
    isWaitingForAnswer({
      channel: {
        first_message_user_id: 'them',
        first_message_time: daysAgo(2),
        has_written: false,
        status: 'proposed',
      },
      memberIds: ['them'],
      leftMemberIds: [],
      myId: 'me',
      inMainList: true,
      now,
      ...props,
    })
  const channel = (fields: Parameters<typeof isWaitingForAnswer>[0]['channel']) => ({
    channel: {
      first_message_user_id: 'them',
      first_message_time: daysAgo(2),
      has_written: false,
      ...fields,
    },
  })

  it('holds a first message from someone else that the member has not answered', () => {
    expect(waiting()).toBe(true)
  })

  it('holds a first message from an admin too, which only loses the kind decline', () => {
    const admin = ENV_CONFIG.adminIds[0]
    expect(waiting({...channel({first_message_user_id: admin}), memberIds: [admin]})).toBe(true)
  })

  it('ends with any message of the member, known from the list or from the last message', () => {
    expect(waiting(channel({has_written: true}))).toBe(false)
    expect(waiting({wroteSince: true})).toBe(false)
  })

  it('is not for a conversation the member opened, a group, or a closed one', () => {
    expect(waiting(channel({first_message_user_id: 'me'}))).toBe(false)
    expect(waiting({memberIds: ['them', 'other']})).toBe(false)
    expect(waiting(channel({status: 'left'}))).toBe(false)
    expect(waiting({memberIds: [], leftMemberIds: ['them']})).toBe(false)
  })

  it('is not for a conversation in a side list of the inbox', () => {
    expect(waiting({inMainList: false})).toBe(false)
  })

  // The days come from the constant, so that changing the limit does not break the test.
  it('stops once the first message is older than the limit', () => {
    expect(waiting(channel({first_message_time: daysAgo(WAITING_ANSWER_MAX_DAYS - 1)}))).toBe(true)
    expect(waiting(channel({first_message_time: daysAgo(WAITING_ANSWER_MAX_DAYS + 1)}))).toBe(false)
  })

  it('finds nothing waiting when the API does not say who opened the conversation', () => {
    expect(waiting({channel: {status: 'proposed'}})).toBe(false)
  })
})
