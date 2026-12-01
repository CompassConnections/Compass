import {PushNotifications} from '@capacitor/push-notifications'
import {debug} from 'common/logger'
import {messageNotificationTag} from 'common/notifications'
import {isAndroidApp, isNativeApp} from 'web/lib/util/webview'

/**
 * Dismisses the push notifications of a conversation, once it is read in the app.
 *
 * Needed since a conversation's notifications are grouped rather than replaced
 * (docs/push-notifications.md): without this, messages already read would stay in the merged
 * notification on Android and the web, and in the stack on iOS, and come back with the next message.
 *
 * Found by tag: Android exposes the notification tag; iOS exposes only the push's data, which the
 * server fills with the same tag; the web asks the service worker for notifications with that tag.
 *
 * Never throws: a failure here must not get in the way of marking the conversation seen.
 */
export async function dismissMessageNotifications(channelId: number) {
  const tag = messageNotificationTag(channelId)
  try {
    if (isNativeApp()) {
      const {notifications} = await PushNotifications.getDeliveredNotifications()
      const matching = notifications.filter((n) => n.tag === tag || n.data?.tag === tag)
      if (matching.length)
        await PushNotifications.removeDeliveredNotifications({notifications: matching})
      return
    }
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
    const registration = await navigator.serviceWorker.getRegistration()
    const open = (await registration?.getNotifications({tag})) ?? []
    open.forEach((notification) => notification.close())
  } catch (err) {
    // iOS rejects getDeliveredNotifications until push registration has run in this session.
    debug('Could not dismiss message notifications', err)
  }
}

/**
 * Removes the Android app's conversation shortcuts and the senders' photos it keeps for message
 * notifications, at sign-out, so the next member to use the phone does not see the previous one's
 * conversations on the app icon or in the share sheet (docs/push-notifications.md). Never throws.
 */
export function clearConversations() {
  try {
    if (!isAndroidApp()) return
    // Typed here as well as in pages/_document.tsx: the test build reaches this file without it.
    const bridge = (window as Window & {AndroidBridge?: {clearConversations?: () => void}})
      .AndroidBridge
    bridge?.clearConversations?.()
  } catch (err) {
    debug('Could not clear conversation shortcuts', err)
  }
}
