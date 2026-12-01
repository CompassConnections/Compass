# Push notifications

Pushes go out from `backend/shared/src/mobile.ts`: `sendWebNotifications` (Web Push, to the service worker)
and `sendMobileNotifications` (FCM, to both the Android and the iOS app). `buildPushMessage` builds the FCM
message for one token: a single message with an `android` block and an `apns` block, each platform ignoring
the other's.

Every payload has a `collapseKey`. For most pushes (search alerts, connection interests, profile access,
spaces, referrals) it means "replace": a new push with the same key takes the place of the one showing, on
all three platforms (Android `collapseKey` and notification `tag`, APNs `apns-collapse-id`, web `tag`).

## Private messages

A private message is different: it is sent with `conversation: true`, and its key is the conversation's tag
(`messageNotificationTag(channelId)` in `common/src/notifications.ts`, `channel-<id>`). The messages of a
conversation then show together, the way messaging apps do, instead of each replacing the last. The merge is
done on the device, by each platform's own means:

- **Android**: one notification per conversation, to which each new message is appended
  (`NotificationCompat.MessagingStyle`). The server sends the message as a data-only FCM message
  (`data.style = 'messaging'`, plus the tag, sender name, text and endpoint), which FCM does not display.
  `CompassMessagingService` receives it and `MessageNotifications.show` appends it to the notification of
  that tag, or starts a new one if none is showing. The service extends the push plugin's own service (which
  the manifest removes), so `pushNotificationReceived` and token refreshes still reach the JS side. No FCM
  `collapseKey`, so the messages queued while the phone was offline all arrive.
- **iOS**: each message is its own notification, without `apns-collapse-id`, and carries the tag as its
  `thread-id`, so iOS stacks a conversation's notifications together. Server-side only.
- **Web**: the service worker (`web/public/service-worker.js`) reads the notification already showing for
  the tag and shows a new one with the last five messages, one per line (each cut short once there is more
  than one), with `renotify` so it alerts again. The texts are kept in the notification's `data`. A click
  brings forward a tab already on the conversation, or opens one, and only once: Chrome on a Linux desktop
  has been seen to send one click per update of the notification.

As before, nothing is shown while the app is on screen: the unread badge updates live.

## Old Android builds

An Android build without `CompassMessagingService` shows nothing for a data-only push. So the server has to
know, per token, whether the app draws message notifications itself: that is
`push_subscriptions_mobile.renders_message_notifications`. `web/lib/service/native-push.ts` sends
`rendersMessageNotifications: true` with the token when `window.AndroidBridge.rendersMessageNotifications()`
exists and returns true. It asks the native code rather than assuming it, since a dev build can load a newer
web bundle than its native code. The flag is saved on every launch, so a row flips once the app is updated.

Every token without the flag (older Android builds, iOS) keeps getting a notification message for each
private message, which on Android replaces the previous one of the conversation, as before.

## The Messages channel

On Android, message notifications are posted on their own channel, `messages` ("Messages"), at
`IMPORTANCE_HIGH`, so a new message shows as a heads-up banner over whatever app is open rather than only as a
status-bar icon. The other pushes stay on FCM's default channel. The channel shows in the app's notification
settings, where a member can lower it. Android never lets an app raise the importance of a channel that
already exists, so changing it later means a new channel id.

## The sender's photo and conversation shortcuts

On Android a message notification shows the sender's photo, the way WhatsApp does. The server adds the
sender's `avatarUrl` to the push data as `avatar`, only for tokens whose app draws message notifications.
`Avatars.load` (in `CompassMessagingService`) downloads it with a 3-second timeout. It then scales it down to
256 px, crops it square and caches it in the app's cache directory by URL, so a conversation costs one download.
When the photo can't be had in time, the message shows without it.

The photo becomes the icon of the sender's `Person`. Each conversation also gets a long-lived dynamic shortcut
(id = the conversation's tag), linked to the notification with `setShortcutInfo`. From Android 11 the shortcut is what
makes it a conversation notification: the photo large with the Compass icon as a badge in its corner, in the
Conversations section above other notifications, and the option to make it a priority conversation. The photo is
laid out as an adaptive icon, so the phone gives it its own icon shape. Below Android 11 the photo is the large
icon instead.

Android posts a notification linked to a shortcut only after checking the shortcut, which takes a moment. So
`MessageNotifications.show` waits (up to 2 seconds, on the service's background thread) until the notification is
listed as active: otherwise a second message arriving right behind the first, as the messages queued while the
phone was offline do, would not find it and would replace it.

The shortcuts also show on a long press of the app icon and in the share sheet, so sign-out removes them and the
cached photos (`clearConversations` in `web/lib/service/message-notifications.ts`, through `AndroidBridge`). A
shortcut opens the same intent as a tap on the notification, so it lands on the conversation.

iOS and the web don't show the photo: iOS would need a Notification Service Extension and the Communication
Notifications capability, and the web notification keeps the app icon.

## Clearing on read

Since a conversation's notifications are merged or stacked, the messages already read would otherwise stay
in them and come back with the next message. When a conversation is marked seen
(`setAsSeen` in `web/pages/messages/[channelId].tsx`), `dismissMessageNotifications`
(`web/lib/service/message-notifications.ts`) removes its notifications: on Android by notification tag, on iOS
by the tag in the push's `data` (the only part iOS exposes), on the web through the service worker's
`getNotifications({tag})`.

## Testing

- Server message (including who gets the sender's photo): `backend/shared/tests/unit/push-message.unit.test.ts`.
- Service worker merge: `web/tests/unit/service-worker-push.test.ts`.
- Android notification (merging, channel, photo, conversation shortcut): `android/app/src/androidTest/.../MessageNotificationsTest.java`, on an emulator or
  device, from `android/`:
  `./gradlew :app:connectedDebugAndroidTest -Pandroid.testInstrumentationRunnerArguments.class=com.compassconnections.app.MessageNotificationsTest`.
