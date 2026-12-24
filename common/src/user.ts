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
  // Who this member blocked, and who blocked them (docs/blocks.md). On the record the API sends to
  // its owner (`me/private`) the two lists are filled from the `user_blocks` table, and that is where
  // the web reads them. On the server, ask `shared/supabase/blocks` and not these two: the copies
  // stored in `private_users.data` are only kept up for the releases that still read them.
  blockedUserIds: string[]
  blockedByUserIds: string[]
  locale?: string
  // What tripped the automatic hold they are under, if any — see HOLD_CAUSES in common/moderation/ban.ts.
  holdCause?: HoldCause | null
  // When a moderator last decided on a ban of this account (placed, lifted or changed), in ms.
  // Reports older than it no longer count towards an automatic hold.
  holdReviewedTime?: number
  // The moderator who placed the hold by hand, when one did: today only a required photo
  // verification (docs/photo-verification.md). Cleared with `holdCause`.
  holdPlacedBy?: string | null
  // The moderator whose request for a verified main photo still stands (docs/photo-verification.md
  // §5.1). It outlasts the hold: once the member has passed, a save that leaves their main photo
  // unverified holds the account again. Cleared when a moderator takes the request back or decides
  // on the account by hand.
  photoVerificationRequiredBy?: string | null
}

export type UserActivity = {
  user_id: string // same as User.id
  last_online_time: string
}

export type UserAndPrivateUser = {user: User; privateUser: PrivateUser}
