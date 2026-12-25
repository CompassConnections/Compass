import {logApiError} from 'common/logger'
import {NOTIFICATIONS_PER_PAGE, type StoredNotification} from 'common/notifications'
import {type User} from 'common/user'
import {first, groupBy, sortBy} from 'lodash'
import {useEffect, useMemo} from 'react'
import {api, apiRecent, forgetRecent} from 'web/lib/api'
import {useLocale} from 'web/lib/locale'

import {useApiSubscription} from './use-api-subscription'
import {usePersistentLocalState} from './use-persistent-local-state'

export function useGroupedUnseenNotifications(userId: string, selectTypes?: string[]) {
  const notifications = useUnseenNotifications(userId)?.filter((n) =>
    selectTypes ? selectTypes.includes(n.sourceType) : true,
  )
  return useMemo(() => {
    return notifications ? groupNotificationsForIcon(notifications) : undefined
  }, [notifications])
}

export function useGroupedNotifications(user: User, selectTypes?: string[]) {
  const notifications = useNotifications(user.id)?.filter((n) =>
    selectTypes ? selectTypes.includes(n.sourceType) : true,
  )
  const sortedNotifications = notifications
    ? sortBy(notifications, (n) => -n.createdTime)
    : undefined

  const [groupedNotifications, mostRecentNotification] = groupGeneralNotifications(
    sortedNotifications,
    ['loan_income', 'contract_from_followed_user'],
  )

  return useMemo(
    () => ({
      mostRecentNotification,
      groupedNotifications,
    }),
    [notifications],
  )
}

function groupGeneralNotifications(
  sortedNotifications: StoredNotification[] | undefined,
  except: string[],
) {
  if (!sortedNotifications) return []

  const groupedNotificationsByDayAndContract = groupBy(
    sortedNotifications.filter((n) => !except.includes(n.reason ?? '')),
    (n) =>
      new Date(n.createdTime).toDateString() +
      (n.sourceType === 'betting_streak_bonus' || n.reason === 'quest_payout'
        ? 'quest_payout'
        : n.sourceType === 'profile_like'
          ? 'profile_like'
          : n.sourceType === 'profile_ship'
            ? 'profile_ship'
            : n.data?.isPartner
              ? 'isPartner'
              : 'unknown'),
  )
  const mostRecentNotification = first(sortedNotifications)
  const groupedNotifications = groupNotifications(groupedNotificationsByDayAndContract)

  return [groupedNotifications, mostRecentNotification] as const
}

function useNotifications(userId: string, count = 15 * NOTIFICATIONS_PER_PAGE) {
  const [notifications, setNotifications] = usePersistentLocalState<
    StoredNotification[] | undefined
  >(undefined, 'notifications-' + userId)
  const {locale} = useLocale()
  // `recent`: when the hook is drawn. The bell is on every page, several times over (the sidebar,
  // the bottom bar), so each page change asked for the list four times; what arrives in between
  // comes through the subscription below.
  const fetchNotifications = (recent = false) => {
    if (userId)
      (recent ? apiRecent : api)('get-notifications', {limit: count, locale})
        .then((data) => {
          setNotifications(data)
        })
        // Keeps the list there is. This runs on each reconnect, so often on a device just waking up
        // with no network yet: the next reconnect or page load asks again.
        .catch((e) => logApiError('get-notifications', e))
  }
  useEffect(() => {
    fetchNotifications(true)
  }, [userId, locale])
  useApiSubscription({
    topics: [`user-notifications/${userId}`],
    onReconnect: () => fetchNotifications(),
    onBroadcast: ({data}) => {
      const notification = data.notification as Partial<StoredNotification> | undefined
      // The list read a moment ago does not hold this one: a bell drawn next must not put it back.
      forgetRecent('get-notifications')
      // A bulk announcement broadcasts only `{templateId, notificationId}` (createUserNotifications
      // in backend/shared/src/supabase/notifications.ts); prepended as it is, it drew a blank row
      // until the next reload. Fetch the full list instead, which carries its text.
      if (!notification?.id || !notification.createdTime) {
        fetchNotifications()
        return
      }
      setNotifications((notifs) => [notification as StoredNotification, ...(notifs ?? [])])
    },
  })
  return notifications
}

function useUnseenNotifications(userId: string, count = NOTIFICATIONS_PER_PAGE) {
  const notifs = useNotifications(userId, count)
  return notifs?.filter((n) => !n.isSeen)
}

const groupNotifications = (notifications: Record<string, StoredNotification[]>) => {
  return Object.entries(notifications).map(([key, value]) => ({
    notifications: value,
    groupedById: key,
    isSeen: value.every((n: any) => n.isSeen),
  }))
}

function groupNotificationsForIcon(notifications: StoredNotification[]) {
  const sortedNotifications = sortBy(notifications, (n) => -n.createdTime)
  const notificationGroupsByDayOrDayAndContract = groupBy(
    sortedNotifications,
    (notification) => new Date(notification.createdTime).toDateString() + notification.sourceTitle,
  )

  return groupNotifications(notificationGroupsByDayOrDayAndContract)
}
