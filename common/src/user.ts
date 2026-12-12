import {BanReason, HoldCause} from 'common/moderation/ban'

import {notification_preferences} from './user-notification-preferences'

export type BaseUser = {
  id: string
  name: string
  username: string
}

export type User = BaseUser & {
  createdTime: number
  avatarUrl: string
  isBannedFromPosting?: boolean
  // Why they are banned, when they are. Drives what we tell them — see common/moderation/ban.ts.
  banReason?: BanReason | null
  userDeleted?: boolean
  // The account given to the store reviewers: hidden from members like a paused profile, whatever
  // its pause switch says. Set by hand on the row (`users.is_demo`, docs/demo-account.md).
  isDemo?: boolean
}

export type PrivateUser = {
  id: string // same as User.id
  email?: string
  initialDeviceToken?: string
  initialIpAddress?: string
  notificationPreferences: notification_preferences
  blockedUserIds: string[]
  blockedByUserIds: string[]
  locale?: string
  // What tripped the automatic hold they are under, if any — see HOLD_CAUSES in common/moderation/ban.ts.
  holdCause?: HoldCause | null
  // When a moderator last decided on a ban of this account (placed, lifted or changed), in ms.
  // Reports older than it no longer count towards an automatic hold.
  holdReviewedTime?: number
}

export type UserActivity = {
  user_id: string // same as User.id
  last_online_time: string
}

export type UserAndPrivateUser = {user: User; privateUser: PrivateUser}
