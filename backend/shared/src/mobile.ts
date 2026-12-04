import {debug} from 'common/logger'
import * as admin from 'firebase-admin'
import {TokenMessage} from 'firebase-admin/lib/messaging/messaging-api'
import {isEqual, keys} from 'lodash'
import {log} from 'shared/monitoring/log'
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
  // The texts are cut before anything else: a push service refuses a payload over about 4 KB.
  const bounded = boundWebPushPayload(payload)
  // Retrieve subscription from the database
  const subscriptions = await getSubscriptionsFromDB(pg, userId)
  for (const subscription of subscriptions) {
    try {
      debug('Sending notification to:', subscription.endpoint, bounded)
      await webPush.sendNotification(subscription, bounded)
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

/**
 * A web push payload (the JSON of a {@link PushPayload}) with its title and text cut, as for an
 * OS-drawn mobile notification, and an oversized photo or image URL left out. Web Push encrypts the
 * payload into one record of 4096 bytes, about 3990 of them for the payload itself, and a push service
 * refuses more. A payload within the caps comes back exactly as given. The service worker keeps the last
 * five texts of a conversation in the notification's data, so the cap also bounds what it stores.
 */
export function boundWebPushPayload(payload: string): string {
  let parsed: unknown
  try {
    parsed = JSON.parse(payload)
  } catch {
    return payload
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return payload
  const bounded = boundPayload(parsed as PushPayload, MAX_ALERT_BODY_BYTES)
  return isEqual(bounded, parsed) ? payload : JSON.stringify(bounded)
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
      platform: toPushPlatform(subscription.platform),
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

export type PushPlatform = 'ios' | 'android'

/** `push_subscriptions_mobile.platform` (text), or undefined when it is neither known value. */
export function toPushPlatform(platform: unknown): PushPlatform | undefined {
  return platform === 'ios' || platform === 'android' ? platform : undefined
}

export interface PushTarget {
  // The token's platform, as saved by save-subscription-mobile: the message then carries only that
  // platform's block (see buildPushMessage). Unknown, it carries both.
  platform?: PushPlatform
  // The token's app draws message notifications itself (Android builds with CompassMessagingService),
  // as saved by save-subscription-mobile. False for older Android builds and for iOS.
  rendersMessageNotifications?: boolean
  // Who the token belongs to and its push_subscriptions_mobile row: what a reply token is bound to.
  userId?: string
  subscriptionId?: number
}

/*
 * Size caps, in UTF-8 bytes. FCM refuses a message over 4096 bytes ("Message is too large",
 * `messaging/invalid-argument`); it measures the `data` together with each platform's block, and
 * checks the `apns` block even for an Android token. Web Push holds about as much. Every text a push
 * carries is cut at a word with an ellipsis (truncateNotificationText), and an oversized link is left
 * out, so that no member's text can make a push fail. docs/push-notifications.md, "Size caps".
 */

/**
 * The longest message text sent to an app that draws message notifications (in `data.body`). It
 * shares the data with the title, the photo's URL, the reply token and the profile path, and an
 * expanded notification shows far less than this anyway.
 */
export const MAX_RENDERED_BODY_BYTES = 2000

/**
 * The longest text of a notification the operating system draws: the iOS alert, the notification
 * FCM draws on an older Android build, and a web notification. Each shows a few lines; iOS about 4
 * collapsed and some 20 expanded.
 */
export const MAX_ALERT_BODY_BYTES = 1000

/**
 * The longest title: the sender's name for a message. `cleanDisplayName` keeps a name to 30 UTF-16
 * units (90 bytes at most) since it exists; a name saved before that, or a longer translated title,
 * is cut here.
 */
export const MAX_TITLE_BYTES = 120

/**
 * Links carried as they are or not at all: a cut URL or path is worse than none. The photo URLs are
 * Firebase Storage or our own (`isOwnImageUrl`), some 100 to 250 bytes; the profile path is
 * `/<username>`, at most 26 bytes since `cleanUsername`.
 */
export const MAX_LINK_BYTES: Record<'avatarUrl' | 'imageUrl' | 'profilePath', number> = {
  avatarUrl: 512,
  imageUrl: 512,
  profilePath: 128,
}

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
 * The payload with its title cut to {@link MAX_TITLE_BYTES}, its text to `maxBodyBytes` when given,
 * and each link over {@link MAX_LINK_BYTES} left out. A payload within the caps is returned with the
 * same fields and values.
 */
function boundPayload<T extends Partial<PushPayload>>(payload: T, maxBodyBytes?: number): T {
  const bounded = {...payload}
  if (typeof bounded.title === 'string')
    bounded.title = truncateNotificationText(bounded.title, MAX_TITLE_BYTES)
  if (maxBodyBytes != null && typeof bounded.body === 'string')
    bounded.body = truncateNotificationText(bounded.body, maxBodyBytes)
  for (const key of keys(MAX_LINK_BYTES) as (keyof typeof MAX_LINK_BYTES)[]) {
    const value = bounded[key]
    if (typeof value === 'string' && Buffer.byteLength(value, 'utf8') > MAX_LINK_BYTES[key])
      delete bounded[key]
  }
  return bounded
}

/**
 * The FCM message for one token. It carries the block of the token's platform only (`target.platform`):
 * `android` for an Android token, `apns` for an iOS one. FCM checks both blocks against its size limit
 * whatever the token, so an iOS alert sent along to an Android token could fail the send. With the
 * platform unknown the message carries both, each platform ignoring the other's; a token whose app
 * draws message notifications is an Android one (only the Android app saves that flag), so it gets the
 * `android` block alone even then.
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
 * Every text is capped (see the size caps above): the title to {@link MAX_TITLE_BYTES}, the text of a
 * notification the system draws (the iOS alert, the notification FCM draws on Android) to
 * {@link MAX_ALERT_BODY_BYTES}, and a link over its cap is left out. A payload within the caps is sent
 * as given.
 *
 * Only for a token whose app draws message notifications (Android), the data also carries:
 * - `body`, cut to {@link MAX_RENDERED_BODY_BYTES} at a word, so the data fits FCM's 4 KB with the
 *   rest;
 * - `replyToken`, when the payload names a `replyChannelId` and the target its user and subscription:
 *   a signed token (`shared/push-reply-token.ts`) with which the app's Reply action posts to
 *   `reply-from-notification`. Left out when `PUSH_REPLY_TOKEN_SECRET` is not set, and the
 *   notification then has no Reply action;
 * - `profilePath`, when the payload has one (the first message of a 1:1 conversation): the path the
 *   notification's "View profile" action opens.
 * An Android build from before these actions ignores the extra keys. iOS gets neither, and could carry
 * the token in `data` later the same way (docs/push-notifications.md).
 */
export function buildPushMessage(
  token: string,
  rawPayload: PushPayload,
  target: PushTarget = {},
): TokenMessage {
  const payload = boundPayload(rawPayload)
  const alertBody = truncateNotificationText(payload.body, MAX_ALERT_BODY_BYTES)
  const tag = payload.collapseKey
  const conversation = !!payload.conversation && !!tag
  const clientRendered = conversation && !!target.rendersMessageNotifications
  const platform = target.platform ?? (target.rendersMessageNotifications ? 'android' : undefined)

  const android: TokenMessage['android'] = clientRendered
    ? // Data-only, so FCM hands the message to the app's service even in the background. High
      // priority so it is delivered right away rather than batched for Doze.
      {priority: 'high'}
    : {
        // FCM-side: if the device is offline, only the latest message of a conversation is delivered
        collapseKey: payload.collapseKey,
        notification: {
          title: payload.title,
          body: alertBody,
          imageUrl: payload.imageUrl || undefined, // 👈 publicly accessible HTTPS URL
          // Tray-side: a new notification replaces the previous one carrying the same tag
          tag: payload.collapseKey,
        },
      }

  // Without this block an iOS token gets a *data-only* push: nothing is displayed and APNs is
  // free to delay or drop it. The alert has to be spelled out here — the `android` block above is
  // ignored on iOS, and there is no cross-platform `notification` field we could share, because
  // that one would then also apply on Android and duplicate the tray entry.
  const apns: TokenMessage['apns'] = {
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
        alert: {title: payload.title, body: alertBody},
        sound: 'default',
        // Sent as `thread-id`: iOS stacks the notifications of one conversation together.
        ...(conversation ? {threadId: tag} : {}),
      },
    },
    // Rich images additionally need a Notification Service Extension target to download and
    // attach them; until that exists this is a no-op and the plain alert still shows.
    fcmOptions: payload.imageUrl ? {imageUrl: payload.imageUrl} : undefined,
  }

  return {
    token,
    ...(platform !== 'ios' ? {android} : {}),
    ...(platform !== 'android' ? {apns} : {}),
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

/**
 * Whether a failed FCM send says the token itself is gone or invalid, so that its
 * push_subscriptions_mobile row can be deleted. Everything else keeps the row: an orphan row costs one
 * failed send per push, a row deleted wrongly costs the member every notification until the app saves
 * its token again (at its next launch while signed in).
 *
 * - `registration-token-not-registered` (FCM `UNREGISTERED` / `NOT_FOUND`): the app was uninstalled or
 *   the token replaced. Also what a well-formed token FCM does not know returns.
 * - `invalid-registration-token`: only from FCM's legacy API, kept for completeness.
 * - `invalid-argument` (`INVALID_ARGUMENT`) is FCM's answer both to a malformed token and to a bad
 *   message, a message over 4096 bytes among them ("Message is too large. The maximum is 4K (4096
 *   bytes)."). firebase-admin keeps only FCM's message text, so only that tells the two apart: a
 *   malformed token, a raw APNs token among them, comes back as "The registration token is not a
 *   valid FCM registration token". Should FCM reword it, such rows are kept, the safe side.
 *
 * Kept as well: `mismatched-credential` (a token of another Firebase project, or the server's own
 * credentials wrong) and `third-party-auth-error` (the APNs key), which can fail every send at once.
 */
export function isTokenGoneError(error: {code?: string; message?: string}): boolean {
  switch (error.code) {
    case 'messaging/registration-token-not-registered':
    case 'messaging/invalid-registration-token':
      return true
    case 'messaging/invalid-argument':
      return /registration token is not a valid FCM registration token/i.test(error.message ?? '')
    default:
      return false
  }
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
      const tokenGone = isTokenGoneError(firebaseError)
      log.warn('Firebase push failed', {
        code: firebaseError.code,
        error: firebaseError.message,
        userId,
        subscriptionId: target.subscriptionId,
        platform: target.platform,
        removingSubscription: tokenGone,
      })

      // Handle specific error cases here if needed
      // For example, if token is no longer valid: only then is the row deleted. A failure of the
      // message itself (too large, a bad APNs setup, anything not about the token) keeps it, so the
      // member's next push can still arrive. See isTokenGoneError.
      if (tokenGone) {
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
                select id, token, platform, renders_message_notifications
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
