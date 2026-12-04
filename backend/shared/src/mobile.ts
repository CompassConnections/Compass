import {debug} from 'common/logger'
import * as admin from 'firebase-admin'
import {TokenMessage} from 'firebase-admin/lib/messaging/messaging-api'
import {signReplyToken} from 'shared/push-reply-token'
import {SupabaseDirectClient} from 'shared/supabase/init'
import webPush from 'web-push'

export async function sendWebNotifications(
  pg: SupabaseDirectClient,
  userId: string,
  payload: string,
) {
  webPush.setVapidDetails(
    'mailto:hello@compassmeet.com',
    process.env.VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!,
  )
  // Retrieve subscription from the database
  const subscriptions = await getSubscriptionsFromDB(pg, userId)
  for (const subscription of subscriptions) {
    try {
      debug('Sending notification to:', subscription.endpoint, payload)
      await webPush.sendNotification(subscription, payload)
    } catch (err: any) {
      console.log('Failed to send notification', err)
      if (err.statusCode === 410 || err.statusCode === 404) {
        console.warn('Removing expired push subscription')
        debug('Removing expired subscription', subscription.endpoint)
        await removeSubscription(pg, subscription.endpoint, userId)
      } else {
        console.error('Push failed', err)
      }
    }
  }
}

export async function getSubscriptionsFromDB(pg: SupabaseDirectClient, userId: string) {
  try {
    const subscriptions = await pg.manyOrNone(
      `
                select endpoint, keys
                from push_subscriptions
                where user_id = $1
      `,
      [userId],
    )

    return subscriptions.map((sub) => ({
      endpoint: sub.endpoint,
      keys: sub.keys,
    }))
  } catch (err) {
    console.error('Error fetching subscriptions', err)
    return []
  }
}

async function removeSubscription(pg: SupabaseDirectClient, endpoint: any, userId: string) {
  await pg.none(
    `DELETE
     FROM push_subscriptions
     WHERE endpoint = $1
       AND user_id = $2`,
    [endpoint, userId],
  )
}

async function removeMobileSubscription(pg: SupabaseDirectClient, token: any, userId: string) {
  await pg.none(
    `DELETE
     FROM push_subscriptions_mobile
     WHERE token = $1
       AND user_id = $2`,
    [token, userId],
  )
}

export async function sendMobileNotifications(
  pg: SupabaseDirectClient,
  userId: string,
  payload: PushPayload,
) {
  const subscriptions = await getMobileSubscriptionsFromDB(pg, userId)
  console.log('Sending mobile notifications to:', subscriptions.length, 'devices')
  for (const subscription of subscriptions) {
    await sendPushToToken(pg, userId, subscription.token, payload, {
      rendersMessageNotifications: !!subscription.renders_message_notifications,
      userId,
      subscriptionId: subscription.id,
    })
  }
}

export interface PushPayload {
  title: string
  body: string
  url: string
  data?: Record<string, string>
  imageUrl?: string
  // Notifications sharing a collapseKey replace each other instead of stacking, so a
  // conversation only ever occupies one slot in the tray. See buildPushMessage.
  collapseKey?: string
  // A message of a private conversation, whose collapseKey is the conversation's tag. Its
  // notifications are grouped per conversation instead of replaced: merged into one notification on
  // Android (by the app) and on the web (by the service worker), stacked under one thread on iOS.
  // See docs/push-notifications.md.
  conversation?: boolean
  // The sender's photo, for a conversation message. Only the Android app that draws message
  // notifications uses it (as the sender's picture and the conversation shortcut's icon); see
  // docs/push-notifications.md.
  avatarUrl?: string
  // The conversation the receiver may answer from the notification: the push then carries a reply
  // token for it (see buildPushMessage). Left out for a message that cannot be answered (a kind
  // decline closes the conversation). Mobile only: never part of a web push.
  replyChannelId?: number
  // The sender's profile, as an in-app path (`/<username>`), on the first message of a 1:1
  // conversation: the Android notification then has a "View profile" action. Mobile only.
  profilePath?: string
}

export interface PushTarget {
  // The token's app draws message notifications itself (Android builds with CompassMessagingService),
  // as saved by save-subscription-mobile. False for older Android builds and for iOS.
  rendersMessageNotifications?: boolean
  // Who the token belongs to and its push_subscriptions_mobile row: what a reply token is bound to.
  userId?: string
  subscriptionId?: number
}

/**
 * The longest message text, in UTF-8 bytes, sent to an app that draws message notifications. An FCM
 * data payload holds 4096 bytes, shared with the title, the photo's URL and the reply token, and an
 * expanded notification shows far less than this anyway. Cut at a word where there is one, with an
 * ellipsis, so the notification never ends mid-word.
 */
export const MAX_RENDERED_BODY_BYTES = 2000

const MAX_WORD_BACKTRACK = 40

export function truncateNotificationText(text: string, maxBytes = MAX_RENDERED_BODY_BYTES) {
  if (Buffer.byteLength(text, 'utf8') <= maxBytes) return text
  const ellipsis = '…'
  const budget = maxBytes - Buffer.byteLength(ellipsis, 'utf8')
  // By code point, so a character outside the BMP (an emoji) is never split in two.
  let cut = ''
  let bytes = 0
  for (const char of text) {
    const size = Buffer.byteLength(char, 'utf8')
    if (bytes + size > budget) break
    cut += char
    bytes += size
  }
  // Back to the last space if it is not too far back: a very long word (a link) is cut where it is.
  const lastSpace = cut.search(/\s\S*$/)
  if (lastSpace > 0 && cut.length - lastSpace <= MAX_WORD_BACKTRACK) cut = cut.slice(0, lastSpace)
  return cut.trimEnd() + ellipsis
}

/**
 * The FCM message for one token. One message carries both an `android` and an `apns` block; each
 * platform ignores the other's.
 *
 * A conversation payload (`payload.conversation`) differs in three ways:
 * - to a token whose app draws message notifications, the Android block is data-only: FCM displays
 *   nothing, and the app's messaging service appends the message to the conversation's notification.
 *   No collapseKey either, so the messages queued while the phone was offline all arrive. An older
 *   Android build would show nothing for a data-only push, so every other token keeps getting a
 *   notification message that replaces the previous one of the conversation;
 * - on iOS, no `apns-collapse-id` (each message is its own notification) and a `thread-id`, which
 *   stacks a conversation's notifications together;
 * - the tag goes in `data` on both platforms, so the app can find the conversation's delivered
 *   notifications again and dismiss them once it is read (iOS exposes only `data` for that).
 *
 * Only for a token whose app draws message notifications (Android), the data also carries:
 * - `body`, cut to {@link MAX_RENDERED_BODY_BYTES} at a word, so the data fits FCM's 4 KB with the
 *   rest. The `apns` block and every other token keep the full text, as before;
 * - `replyToken`, when the payload names a `replyChannelId` and the target its user and subscription:
 *   a signed token (`shared/push-reply-token.ts`) with which the app's Reply action posts to
 *   `reply-from-notification`. Left out when `PUSH_REPLY_TOKEN_SECRET` is not set, and the
 *   notification then has no Reply action;
 * - `profilePath`, when the payload has one (the first message of a 1:1 conversation): the path the
 *   notification's "View profile" action opens.
 * An Android build from before these actions ignores the extra keys. iOS gets neither: its pushes are
 * unchanged, and could carry the token in `data` later the same way (docs/push-notifications.md).
 */
export function buildPushMessage(
  token: string,
  payload: PushPayload,
  target: PushTarget = {},
): TokenMessage {
  const tag = payload.collapseKey
  const conversation = !!payload.conversation && !!tag
  const clientRendered = conversation && !!target.rendersMessageNotifications

  const android: TokenMessage['android'] = clientRendered
    ? // Data-only, so FCM hands the message to the app's service even in the background. High
      // priority so it is delivered right away rather than batched for Doze.
      {priority: 'high'}
    : {
        // FCM-side: if the device is offline, only the latest message of a conversation is delivered
        collapseKey: payload.collapseKey,
        notification: {
          title: payload.title,
          body: payload.body,
          imageUrl: payload.imageUrl || undefined, // 👈 publicly accessible HTTPS URL
          // Tray-side: a new notification replaces the previous one carrying the same tag
          tag: payload.collapseKey,
        },
      }

  return {
    token,
    android,
    // Without this block an iOS token gets a *data-only* push: nothing is displayed and APNs is
    // free to delay or drop it. The alert has to be spelled out here — the `android` block above is
    // ignored on iOS, and there is no cross-platform `notification` field we could share, because
    // that one would then also apply on Android and duplicate the tray entry.
    apns: {
      headers: {
        // 10 = deliver now and wake the app; the default (5) lets iOS sit on it for power saving.
        'apns-priority': '10',
        // The APNs analogue of collapseKey: a later notification replaces the earlier one carrying
        // the same id, so a conversation occupies one slot rather than stacking.
        // Not for a conversation: each of its messages is its own notification, grouped by threadId.
        ...(payload.collapseKey && !conversation ? {'apns-collapse-id': payload.collapseKey} : {}),
      },
      payload: {
        aps: {
          alert: {title: payload.title, body: payload.body},
          sound: 'default',
          // Sent as `thread-id`: iOS stacks the notifications of one conversation together.
          ...(conversation ? {threadId: tag} : {}),
        },
      },
      // Rich images additionally need a Notification Service Extension target to download and
      // attach them; until that exists this is a no-op and the plain alert still shows.
      fcmOptions: payload.imageUrl ? {imageUrl: payload.imageUrl} : undefined,
    },
    data: {
      endpoint: payload.url,
      ...(conversation ? {tag: tag!} : {}),
      // What the app's messaging service draws the notification from (FCM data values are strings).
      // Keys FCM reserves (`from`, `notification`, `message_type`, `google*`, `gcm*`) are avoided.
      ...(clientRendered
        ? {style: 'messaging', title: payload.title, body: truncateNotificationText(payload.body)}
        : {}),
      ...(clientRendered && payload.avatarUrl ? {avatar: payload.avatarUrl} : {}),
      ...(clientRendered ? replyData(payload, target) : {}),
    },
  }
}

/** The data keys of the notification's actions, for an app that draws message notifications. */
function replyData(payload: PushPayload, target: PushTarget): Record<string, string> {
  const data: Record<string, string> = {}
  if (payload.replyChannelId != null && target.userId && target.subscriptionId != null) {
    const replyToken = signReplyToken({
      userId: target.userId,
      channelId: payload.replyChannelId,
      subscriptionId: target.subscriptionId,
    })
    if (replyToken) data.replyToken = replyToken
  }
  if (payload.profilePath) data.profilePath = payload.profilePath
  return data
}

export async function sendPushToToken(
  pg: SupabaseDirectClient,
  userId: string,
  token: string,
  payload: PushPayload,
  target: PushTarget = {},
) {
  const message = buildPushMessage(token, payload, target)

  try {
    // Fine to create at each call, as it's a cached singleton
    const fcm = admin.messaging()
    debug('Sending notification to:', token, message)
    const response = await fcm.send(message)
    console.log('Push sent successfully:', response)
    return response
  } catch (err: unknown) {
    // Check if it's a Firebase Messaging error
    if (err instanceof Error && 'code' in err) {
      const firebaseError = err as {code: string; message: string}
      console.warn('Firebase error:', firebaseError.code, firebaseError.message)

      // Handle specific error cases here if needed
      // For example, if token is no longer valid:
      if (
        firebaseError.code === 'messaging/registration-token-not-registered' ||
        firebaseError.code === 'messaging/invalid-argument'
      ) {
        console.warn('Removing invalid FCM token')
        await removeMobileSubscription(pg, token, userId)
      }
    } else {
      console.error('Unknown error:', err)
    }
  }
  return
}

export async function getMobileSubscriptionsFromDB(pg: SupabaseDirectClient, userId: string) {
  try {
    const subscriptions = await pg.manyOrNone(
      `
                select id, token, renders_message_notifications
                from push_subscriptions_mobile
                where user_id = $1
      `,
      [userId],
    )

    return subscriptions
  } catch (err) {
    console.error('Error fetching subscriptions', err)
    return []
  }
}
