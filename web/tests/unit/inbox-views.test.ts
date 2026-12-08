import {isUnread, needsSeenTime, NEVER_SEEN} from 'web/lib/channel-seen-times'
import {inboxRowUserIds, inboxView} from 'web/lib/inbox-views'

// What the badge on the messages icon counts: the conversations with something unread
// (web/lib/channel-seen-times.ts) that are in the default list of the inbox (web/lib/inbox-views.ts).

const at = (minute: number) => new Date(Date.UTC(2026, 11, 8, 10, minute))

describe('isUnread', () => {
  it('is unread when someone else wrote after the member last opened the conversation', () => {
    expect(isUnread(at(5).toISOString(), at(1))).toBe(true)
    expect(isUnread(at(5).toISOString(), at(5))).toBe(false)
    expect(isUnread(at(5).toISOString(), at(9))).toBe(false)
  })

  it('compares by the second: the time a conversation read here is stamped with is cut to it', () => {
    const written = new Date(at(5).getTime() + 280)
    expect(isUnread(written.toISOString(), at(5))).toBe(false)
    expect(isUnread(new Date(at(5).getTime() + 1000).toISOString(), at(5))).toBe(true)
  })

  it('is unread from the start when the member never opened the conversation', () => {
    expect(isUnread(at(5).toISOString(), NEVER_SEEN)).toBe(true)
  })

  it('is not unread when nobody else wrote, or before the seen time is known', () => {
    expect(isUnread(null, NEVER_SEEN)).toBe(false)
    expect(isUnread(0, NEVER_SEEN)).toBe(false)
    expect(isUnread(at(5).toISOString(), undefined)).toBe(false)
  })
})

describe('needsSeenTime', () => {
  it('asks about a conversation never asked about, and about an unread one', () => {
    expect(needsSeenTime(at(5).toISOString(), undefined)).toBe(true)
    expect(needsSeenTime(at(5).toISOString(), at(1))).toBe(true)
    expect(needsSeenTime(at(5).toISOString(), NEVER_SEEN)).toBe(true)
  })

  it('does not ask about a conversation known to be read, or one nobody else wrote in', () => {
    expect(needsSeenTime(at(5).toISOString(), at(5))).toBe(false)
    expect(needsSeenTime(null, undefined)).toBe(false)
  })
})

describe('inboxRowUserIds', () => {
  it('names the members still here, and the ones who left only when nobody is', () => {
    expect(inboxRowUserIds(['a'], ['b'])).toEqual(['a'])
    expect(inboxRowUserIds([], ['b', 'b'])).toEqual(['b'])
    expect(inboxRowUserIds(undefined, undefined)).toEqual([])
  })
})

describe('inboxView', () => {
  const ana = {id: 'a', name: 'Ana'}
  const view = (props: Partial<Parameters<typeof inboxView>[0]>) =>
    inboxView({
      userIds: ['a'],
      otherUsers: [ana],
      isBlockedUser: () => false,
      closed: false,
      ...props,
    })

  it('keeps an ordinary conversation in the default list, also while its members load', () => {
    expect(view({})).toBe('all')
    expect(view({otherUsers: undefined})).toBe('all')
    expect(view({otherUsers: []})).toBe('all')
  })

  it('puts a conversation with nobody left, or only nameless accounts, under Deleted', () => {
    expect(view({userIds: [], otherUsers: undefined})).toBe('deleted')
    expect(view({otherUsers: [{id: 'a', name: ''}]})).toBe('deleted')
  })

  it('puts a conversation under Blocked or Banned only when everyone else is', () => {
    const ben = {id: 'b', name: 'Ben', isBannedFromPosting: true}
    expect(view({isBlockedUser: (id) => id === 'a'})).toBe('blocked')
    expect(view({userIds: ['b'], otherUsers: [ben]})).toBe('banned')
    expect(view({userIds: ['a', 'b'], otherUsers: [ana, ben]})).toBe('all')
    // The member's own block wins over the ban, and both over a closed conversation or not.
    expect(view({userIds: ['b'], otherUsers: [ben], isBlockedUser: () => true})).toBe('blocked')
    expect(view({closed: true})).toBe('closed')
    expect(view({userIds: ['b'], otherUsers: [ben], closed: true})).toBe('closed')
  })
})
