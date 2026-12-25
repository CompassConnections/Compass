import {type StoredNotification} from 'common/notifications'
import {WEEK_MS} from 'common/util/time'
import {groupBy, sortBy} from 'lodash'

/** One row of the notifications page: a notification, and how many identical ones it stands for. */
export type NotificationRow = {
  notification: StoredNotification
  count: number
  unread: boolean
}

export const NOTIFICATION_SECTIONS = ['new', 'week', 'earlier'] as const
export type NotificationSectionKey = (typeof NOTIFICATION_SECTIONS)[number]

/** Unread comes first whatever its age, then the last seven days, then the rest. */
export const sectionOf = (row: NotificationRow, now: number): NotificationSectionKey =>
  row.unread ? 'new' : now - row.notification.createdTime < WEEK_MS ? 'week' : 'earlier'

// What a member reads on the row. Two notifications that agree on all of it are the same line
// twice: an announcement sent again, the same reply notified twice.
const contentKey = (n: StoredNotification) =>
  JSON.stringify([
    n.reason,
    n.sourceType,
    n.title,
    n.sourceText,
    n.sourceTitle,
    n.sourceContractTitle,
    n.sourceUserUsername,
    n.sourceSlug,
  ])

/**
 * The rows of the page, newest first. Identical notifications of one section become one row, where
 * the newest of them stood, with their count. They merge within a section only: a repeat that is
 * unread stays under "New" beside the older ones already read.
 */
export function buildNotificationRows(
  notifications: StoredNotification[],
  isUnread: (n: StoredNotification) => boolean,
  now: number,
): NotificationRow[] {
  const rows = sortBy(notifications, (n) => -n.createdTime).map((notification) => ({
    notification,
    count: 1,
    unread: isUnread(notification),
  }))
  const merged = Object.values(
    groupBy(rows, (row) => sectionOf(row, now) + contentKey(row.notification)),
  ).map((same) => ({...same[0], count: same.length}))
  // Unread first, so that a page of the list never shows "New" under an older section.
  return sortBy(merged, [(row) => (row.unread ? 0 : 1), (row) => -row.notification.createdTime])
}

/** The rows of one page under their headings, in the order of `NOTIFICATION_SECTIONS`. */
export function sectionNotificationRows(rows: NotificationRow[], now: number) {
  const bySection = groupBy(rows, (row) => sectionOf(row, now))
  return NOTIFICATION_SECTIONS.filter((key) => bySection[key]?.length).map((key) => ({
    key,
    rows: bySection[key],
  }))
}
