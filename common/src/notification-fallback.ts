import {NotificationReason, StoredNotification} from 'common/notifications'
import {
  IMPACT_PATHS,
  type ImpactPath,
  isSpaceSlug,
  spaceAddedText,
  spaceRemovedText,
  SPACES,
  spaceVerificationText,
} from 'common/spaces'

/**
 * The plain title, text and link of a notification, for an app that does not know its reason.
 *
 * Store apps run the client of the release they were built from, and that client draws only the
 * kinds of notification it knew about. Any other kind falls through to its generic row
 * (`BaseNotification` in web/components/notification-items.tsx), which shows `title`, `sourceText`
 * and links to `sourceSlug`, and nothing else. A notification that composes its words on the client
 * from `reason` and `data`, as the space notices do, leaves those fields empty, and an older app then
 * shows a blank row. That is how the Spaces announcement went missing in apps older than 2.0.0.
 *
 * So the server fills them in from here, in the reader's language, whenever it sends a notification
 * (`get-notifications` and the websocket broadcast), and only where they are empty: a notification
 * that already says something keeps its own words. `Record<NotificationReason, ...>` makes the
 * compiler ask for an entry for every reason the server writes. See docs/app-updates.md.
 */

type T = (key: string, fallback: string, formatter?: any) => string

export type NotificationFallback = {title?: string; sourceText?: string; sourceSlug?: string}

const nameOf = (n: StoredNotification, t: T) =>
  n.sourceUserName?.trim() || t('notifications.fallback.someone', 'Someone')

const profileOf = (n: StoredNotification) =>
  n.sourceUserUsername ? `/${n.sourceUserUsername}` : undefined

const spaceOf = (n: StoredNotification) => {
  const slug = n.data?.space
  return isSpaceSlug(slug) ? SPACES[slug] : undefined
}

const spaceName = (n: StoredNotification, t: T) => {
  const space = spaceOf(n)
  return space ? t(`spaces.${space.slug}.name`, space.name) : undefined
}

const FALLBACKS: Record<NotificationReason, (n: StoredNotification, t: T) => NotificationFallback> =
  {
    new_endorsement: (n, t) => ({
      title: t('notifications.fallback.endorsement', '{name} commented on your profile', {
        name: nameOf(n, t),
      }),
    }),
    comment_on_proposal: (n, t) => ({
      title: t(
        'notifications.fallback.proposal_comment',
        '{name} commented on a proposal you voted on',
        {
          name: nameOf(n, t),
        },
      ),
    }),
    new_profile_like: (n, t) => ({
      title: t('notifications.fallback.like', '{name} liked you', {name: nameOf(n, t)}),
      sourceSlug: profileOf(n),
    }),
    new_profile_ship: (n, t) => ({
      title: t('notifications.fallback.ship', 'You and {name} are being shipped by {creator}', {
        name: nameOf(n, t),
        creator: n.data?.creatorName || t('notifications.fallback.someone', 'Someone'),
      }),
      sourceSlug: profileOf(n),
    }),
    connection_interest_match: (n, t) => {
      const type = String(n.data?.connectionType || n.sourceText || '')
      return {
        title: type
          ? t('notifications.fallback.interest_type', '{name} is interested in a {type} with you', {
              name: nameOf(n, t),
              type: t(`profile.relationship.${type}`, type).toLowerCase(),
            })
          : t('notifications.fallback.interest', '{name} is interested in you', {
              name: nameOf(n, t),
            }),
        sourceSlug: profileOf(n),
      }
    },
    new_search_alerts: (n, t) => {
      const count = Number(n.data?.count ?? 1)
      return {
        title:
          count > 1
            ? t('notifications.search_alert.item_many', '{count} people match your saved search', {
                count,
              })
            : t('notifications.fallback.search_alert_one', '{name} matches your saved search', {
                name: nameOf(n, t),
              }),
      }
    },
    referred_member_joined: (n, t) => ({
      title: t('notifications.fallback.referral', '{name} joined Compass from your link', {
        name: nameOf(n, t),
      }),
      sourceSlug: '/referrals',
    }),
    profile_access: (n, t) => ({
      title:
        n.data?.kind === 'approved'
          ? t('notifications.profile_access.approved', '{name} added you to their circle', {
              name: nameOf(n, t),
            })
          : t('notifications.profile_access.requested', '{name} asked to join your circle', {
              name: nameOf(n, t),
            }),
      sourceSlug: profileOf(n),
    }),
    empty_room: (_n, t) => ({
      title: t('notifications.fallback.empty_room', 'Invite someone you know'),
      sourceSlug: '/referrals',
    }),
    space_added: (n, t) => {
      const space = spaceOf(n)
      if (!space) return {}
      const paths = ((n.data?.paths ?? []) as unknown[]).filter((path): path is ImpactPath =>
        (IMPACT_PATHS as readonly unknown[]).includes(path),
      )
      return {
        title: spaceName(n, t),
        sourceText: spaceAddedText(t, space.slug, paths),
        sourceSlug: space.href,
      }
    },
    space_removed: (n, t) => {
      const space = spaceOf(n)
      if (!space) return {}
      return {
        title: spaceName(n, t),
        sourceText: spaceRemovedText(t, space.slug),
        sourceSlug: '/contact',
      }
    },
    space_verification_approved: (n, t) => {
      const space = spaceOf(n)
      if (!space) return {}
      return {
        title: spaceName(n, t),
        sourceText: spaceVerificationText(t, true, undefined),
        sourceSlug: space.href,
      }
    },
    space_verification_declined: (n, t) => {
      const space = spaceOf(n)
      if (!space) return {}
      return {
        title: spaceName(n, t),
        sourceText: spaceVerificationText(t, false, n.data?.reason),
        sourceSlug: '/settings',
      }
    },
    // The forum (docs/forum.md). No thread title here: the server leaves it out of a space
    // category's notification, and a store build from before the forum has no page to open, so the
    // link shows "Update Compass to see this" there.
    forum_reply: (n, t) => ({
      title: t(
        'notifications.fallback.forum_reply',
        '{name} replied in a forum thread you follow',
        {
          name: nameOf(n, t),
        },
      ),
      sourceSlug: typeof n.data?.threadId === 'number' ? `/forum/${n.data.threadId}` : '/forum',
    }),
    // A new thread from an admin or a moderator, sent to every member who may read it. Its title is
    // `sourceTitle`, absent for a space category for the same reason as above.
    forum_new_thread: (n, t) => ({
      title: n.sourceTitle?.trim()
        ? t('notifications.fallback.forum_new_thread', 'New in the forum: {title}', {
            title: n.sourceTitle.trim(),
          })
        : t('notifications.fallback.forum_new_thread_untitled', 'New in the forum'),
      sourceSlug: typeof n.data?.threadId === 'number' ? `/forum/${n.data.threadId}` : '/forum',
    }),
  }

const hasText = (value: unknown) => typeof value === 'string' && value.trim().length > 0

/** The fallback for one notification, or an empty one for a reason this code does not know. */
export const notificationFallback = (n: StoredNotification, t: T): NotificationFallback => {
  const reason = n.reason as NotificationReason | undefined
  const make =
    reason && Object.prototype.hasOwnProperty.call(FALLBACKS, reason) && FALLBACKS[reason]
  if (!make) return {}
  try {
    return make(n, t)
  } catch {
    // A stored row with data this code does not expect: send it as it is rather than fail the list.
    return {}
  }
}

/**
 * The notification with its empty `title`, `sourceText` and `sourceSlug` filled in from its
 * fallback. A link falls back to `isSeenOnHref`, the page that marks it seen, which is where it
 * points anyway. Fields that already hold something are left alone.
 */
export const withNotificationFallback = <N extends StoredNotification>(n: N, t: T): N => {
  const fallback = notificationFallback(n, t)
  const title = hasText(n.title) ? n.title : fallback.title
  const sourceText = hasText(n.sourceText) ? n.sourceText : (fallback.sourceText ?? n.sourceText)
  const sourceSlug = n.sourceSlug || fallback.sourceSlug || n.isSeenOnHref
  return {
    ...n,
    ...(title !== undefined && {title}),
    sourceText: sourceText ?? '',
    ...(sourceSlug !== undefined && {sourceSlug}),
  }
}

/** Whether an app that does not know this notification's reason would still have words to show. */
export const hasFallbackText = (n: StoredNotification) => hasText(n.title) || hasText(n.sourceText)
