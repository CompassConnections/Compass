// Notification template - stores the shared content for notifications sent to multiple users
export type NotificationTemplate = {
  id: string
  sourceType: string
  title?: string
  sourceText: string // May contain placeholders like "{user}"
  sourceSlug?: string
  sourceUserAvatarUrl?: string
  sourceUpdateType?: 'created' | 'updated' | 'deleted'
  createdTime: number
  data?: {[key: string]: any} // Static data for the template
}

// Notification template translations
export type NotificationTemplateTranslation = {
  templateId: string
  locale: string
  title?: string
  sourceText: string // May contain placeholders like "{user}"
  createdTime: number
}

// User-specific notification data (lightweight - references template)
export type UserNotification = {
  notificationId: string
  userId: string
  templateId: string
  isSeen: boolean
  viewTime?: number
  // Dynamic values to substitute in template placeholders
  templateData?: {[key: string]: string | number | boolean}
}

// Full notification (combines template + user data) - for backwards compatibility
//
// This is a notification as it is read back: a stored row, an API response, what the client draws.
// Its `reason` is a plain string, because rows already stored carry reasons this code may no longer
// know. Code that creates one uses `Notification` below, whose reason must be a known one.
export type StoredNotification = {
  id: string
  userId: string
  title?: string
  reasonText?: string
  reason?: string
  createdTime: number
  viewTime?: number
  isSeen: boolean

  sourceId?: string
  sourceType: string
  sourceUpdateType?: 'created' | 'updated' | 'deleted'

  sourceUserName?: string
  sourceUserUsername?: string
  sourceUserAvatarUrl?: string
  sourceText: string
  data?: {[key: string]: any}

  sourceContractTitle?: string
  sourceContractCreatorUsername?: string
  sourceContractSlug?: string

  sourceSlug?: string
  sourceTitle?: string

  isSeenOnHref?: string

  // New field for template-based notifications
  templateId?: string

  // Dynamic values to substitute in template placeholders
  templateData?: {[key: string]: string | number | boolean}
}

/**
 * Every `reason` the server writes on a notification. A new kind of notification adds its reason
 * here, and the compiler then asks for its fallback in `common/src/notification-fallback.ts`: the
 * title, text and link an app that does not know the reason shows instead (docs/app-updates.md).
 * Store apps run the client of the release they were built from, so the newest kind of notification
 * always reaches some apps that cannot draw it.
 */
export const NOTIFICATION_REASONS = [
  'new_endorsement',
  'comment_on_proposal',
  'new_profile_like',
  'new_profile_ship',
  'connection_interest_match',
  'new_search_alerts',
  'referred_member_joined',
  'profile_access',
  'empty_room',
  'space_added',
  'space_removed',
  'space_verification_approved',
  'space_verification_declined',
  'forum_reply',
  'forum_new_thread',
] as const
export type NotificationReason = (typeof NOTIFICATION_REASONS)[number]

/**
 * A notification as the server creates it. The only difference from `StoredNotification` is that
 * the reason must be one of `NOTIFICATION_REASONS`, so that it has a fallback.
 */
export type Notification = Omit<StoredNotification, 'reason'> & {reason?: NotificationReason}

export const NOTIFICATIONS_PER_PAGE = 30

// export async function getNotifications(db: SupabaseClient, userId: string, limit: number) {
//   const {data} = await db
//     .from('user_notifications')
//     .select('*')
//     .eq('user_id', userId)
//     .order('data->createdTime', {ascending: false} as any)
//     .limit(limit)
//   return data?.map((d: Row<'user_notifications'>) => d)
// }
//
// export async function getUnseenNotifications(db: SupabaseClient, userId: string, limit: number) {
//   const {data} = await db
//     .from('user_notifications')
//     .select('*')
//     .eq('user_id', userId)
//     .eq('data->>isSeen', 'false')
//     .order('data->createdTime', {ascending: false} as any)
//     .limit(limit)
//
//   return data?.map((d: Row<'user_notifications'>) => d) ?? []
// }
//
// export type NotificationReason = any

/**
 * The push-notification tag of a private conversation: the web notification `tag`, the Android
 * notification tag, and the APNs `thread-id`. The server sends it with each message push and the
 * client uses it to find that conversation's notifications again, to merge a new message into them
 * and to dismiss them once the conversation is read. See docs/push-notifications.md.
 */
export const messageNotificationTag = (channelId: number) => `channel-${channelId}`
