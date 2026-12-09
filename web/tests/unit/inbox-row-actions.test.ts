import {inboxRowActions} from 'web/lib/inbox-row-actions'

// What the menu of an inbox row offers (web/lib/inbox-row-actions.ts): the conversation's own menu,
// under the conversation's own conditions.

describe('inboxRowActions', () => {
  const ana = {id: 'a', name: 'Ana', username: 'ana'}
  const ben = {id: 'b', name: 'Ben', username: 'ben'}
  const now = Date.UTC(2026, 11, 9, 10)
  const actions = (props: Partial<Parameters<typeof inboxRowActions>[0]>) =>
    inboxRowActions({
      memberIds: ['a'],
      leftMemberIds: [],
      myStatus: 'joined',
      otherUsers: [ana],
      blockedUserIds: [],
      blockedByUserIds: [],
      unread: false,
      mutedUntil: 0,
      now,
      ...props,
    })

  it('offers the profile, mute, close and block on an ordinary 1:1 conversation', () => {
    expect(actions({})).toEqual(['profile', 'mute', 'close', 'block'])
  })

  it('offers Mark as read on an unread conversation only', () => {
    expect(actions({unread: true})).toEqual(['profile', 'read', 'mute', 'close', 'block'])
  })

  it('offers the way back from a mute while it lasts', () => {
    expect(actions({mutedUntil: now + 1000})).toContain('unmute')
    expect(actions({mutedUntil: now + 1000})).not.toContain('mute')
    expect(actions({mutedUntil: now - 1000})).toContain('mute')
  })

  it('offers Reopen in place of Close, and no mute, in a conversation the member closed', () => {
    expect(actions({myStatus: 'left'})).toEqual(['profile', 'reopen', 'block'])
    // Closed by both: reopening is still the member's half to undo.
    expect(actions({memberIds: [], leftMemberIds: ['a'], myStatus: 'left'})).toContain('reopen')
  })

  it('still offers Close in a conversation only the other member closed', () => {
    expect(actions({memberIds: [], leftMemberIds: ['a']})).toEqual([
      'profile',
      'mute',
      'close',
      'block',
    ])
  })

  it('leaves a group, and blocks nobody and visits nobody from it', () => {
    expect(actions({memberIds: ['a', 'b'], otherUsers: [ana, ben]})).toEqual(['mute', 'leave'])
  })

  it('offers the block and nothing else across one, in either direction', () => {
    expect(actions({blockedUserIds: ['a'], unread: false})).toEqual(['unblock'])
    expect(actions({blockedUserIds: ['a'], myStatus: 'left'})).toEqual(['unblock'])
    // Blocked by them: the caller's own block is still theirs to make.
    expect(actions({blockedByUserIds: ['a']})).toEqual(['block'])
    // Unread is still unread.
    expect(actions({blockedUserIds: ['a'], unread: true})).toEqual(['read', 'unblock'])
  })

  it('offers nothing to mute where nobody can write: a banned or deleted account', () => {
    expect(actions({otherUsers: [{...ana, isBannedFromPosting: true}]})).toEqual([
      'profile',
      'close',
      'block',
    ])
    // The account is gone: nobody in the room and nobody who left it.
    expect(actions({memberIds: [], otherUsers: []})).toEqual(['leave'])
    // Or its row is still there without a name.
    expect(actions({otherUsers: [{id: 'a', name: ''}]})).toEqual(['close'])
  })

  it('offers only what the memberships say while the members load', () => {
    expect(actions({otherUsers: undefined, unread: true})).toEqual(['read', 'close'])
    expect(actions({otherUsers: undefined, myStatus: 'left'})).toEqual([])
  })
})
