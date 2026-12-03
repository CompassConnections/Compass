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
}

export type UserActivity = {
  user_id: string // same as User.id
  last_online_time: string
}

export type UserAndPrivateUser = {user: User; privateUser: PrivateUser}
