import {type StoredNotification} from 'common/notifications'
import {DAY_MS} from 'common/util/time'
import {buildNotificationRows, sectionNotificationRows} from 'web/lib/notification-sections'

const now = 100 * DAY_MS

const notif = (id: string, daysAgo: number, over: Partial<StoredNotification> = {}) =>
  ({
    id,
    userId: 'me',
    createdTime: now - daysAgo * DAY_MS,
    isSeen: true,
    sourceType: 'announcement',
    sourceText: 'This is a notification',
    title: 'Hello world',
    ...over,
  }) as StoredNotification

const unreadById = (ids: string[]) => (n: StoredNotification) => ids.includes(n.id)

describe('buildNotificationRows', () => {
  it('merges identical notifications into the newest one, with their count', () => {
    const rows = buildNotificationRows(
      [
        notif('a', 30),
        notif('b', 28),
        notif('c', 29),
        notif('other', 20, {title: 'Something else'}),
      ],
      () => false,
      now,
    )
    expect(rows.map((r) => [r.notification.id, r.count])).toEqual([
      ['other', 1],
      ['b', 3],
    ])
  })

  it('keeps notifications from different people apart', () => {
    const rows = buildNotificationRows(
      [
        notif('a', 2, {reason: 'referred_member_joined', sourceUserUsername: 'ann'}),
        notif('b', 1, {reason: 'referred_member_joined', sourceUserUsername: 'bob'}),
      ],
      () => false,
      now,
    )
    expect(rows.map((r) => r.count)).toEqual([1, 1])
  })

  it('puts unread rows first and does not merge them with read repeats', () => {
    const rows = buildNotificationRows(
      [notif('read', 1), notif('unread', 3), notif('recent', 0, {title: 'Recent'})],
      unreadById(['unread']),
      now,
    )
    expect(rows.map((r) => [r.notification.id, r.count, r.unread])).toEqual([
      ['unread', 1, true],
      ['recent', 1, false],
      ['read', 1, false],
    ])
  })
})

describe('sectionNotificationRows', () => {
  it('sorts rows under New, This week and Earlier, and leaves out an empty section', () => {
    const rows = buildNotificationRows(
      [
        notif('old-unread', 40, {title: 'A'}),
        notif('week', 6, {title: 'B'}),
        notif('earlier', 8, {title: 'C'}),
      ],
      unreadById(['old-unread']),
      now,
    )
    expect(
      sectionNotificationRows(rows, now).map((s) => [s.key, s.rows.map((r) => r.notification.id)]),
    ).toEqual([
      ['new', ['old-unread']],
      ['week', ['week']],
      ['earlier', ['earlier']],
    ])
    expect(sectionNotificationRows(rows.slice(1, 2), now).map((s) => s.key)).toEqual(['week'])
  })
})
