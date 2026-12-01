package com.compassconnections.app;

import android.app.ActivityManager;
import android.app.KeyguardManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.os.Build;
import android.os.Bundle;
import android.os.Process;
import android.os.SystemClock;
import android.service.notification.StatusBarNotification;
import android.util.Log;

import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import androidx.core.app.Person;
import androidx.core.content.ContextCompat;
import androidx.core.content.LocusIdCompat;
import androidx.core.content.pm.ShortcutInfoCompat;
import androidx.core.content.pm.ShortcutManagerCompat;
import androidx.core.graphics.drawable.IconCompat;

import java.util.ArrayList;
import java.util.List;


/**
 * Draws the notification of a private conversation, the way messaging apps do: one notification per
 * conversation, to which each new message is appended ({@link NotificationCompat.MessagingStyle}).
 *
 * <p>The server sends message pushes to this build as data-only FCM messages (see
 * {@code buildPushMessage} in {@code backend/shared/src/mobile.ts} and docs/push-notifications.md),
 * so FCM displays nothing itself and {@link CompassMessagingService} calls {@link #show}. Kept apart
 * from the service so an instrumented test can call it.
 *
 * <p>Posted on its own channel at high importance, so a message shows as a heads-up banner over
 * whatever app is open. The other notification types stay on FCM's default channel.
 *
 * <p>Each conversation also gets a long-lived shortcut, linked to its notification. From Android 11
 * that is what makes it a conversation notification: the sender's photo large with the app icon as a
 * badge in its corner, in the Conversations section above other notifications, with the option to
 * mark it a priority conversation. The shortcuts also show on a long press of the app icon and in
 * the share sheet; {@link #clearConversations} removes them at sign-out.
 */
public final class MessageNotifications {

    public static final String CHANNEL_ID = "messages";

    /**
     * FCM posts a tagged notification with id 0, so using the same id makes a message notification
     * drawn here replace one of the same conversation that FCM drew before the app was updated.
     */
    public static final int NOTIFICATION_ID = 0;

    /** The data value that marks a push as a conversation message for this class to draw. */
    public static final String STYLE_MESSAGING = "messaging";

    /**
     * How long {@link #show} waits for Android to list the notification it posted. A notification
     * linked to a shortcut is posted only after Android checks the shortcut, which takes a moment; a
     * second message arriving right behind the first (as the messages queued while the phone was
     * offline do) would otherwise not find it among the active notifications and would replace it.
     */
    private static final long POST_WAIT_MS = 2000;

    /** Marks each notification posted, so {@link #awaitPosted} can tell it from the one it replaces. */
    private static final String EXTRA_POSTED_AT = "compass.posted_at";

    private MessageNotifications() {}

    /** Creates the high-importance Messages channel. Idempotent. */
    public static void ensureChannel(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        if (manager == null) return;
        NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                context.getString(R.string.messages_channel_name),
                NotificationManager.IMPORTANCE_HIGH);
        channel.setDescription(context.getString(R.string.messages_channel_description));
        manager.createNotificationChannel(channel);
    }

    /**
     * Appends a message to the notification of its conversation, or posts that notification if none
     * is showing (never shown, dismissed, or drawn by FCM before the update, which has no message
     * list to extend).
     *
     * @param tag       the conversation's tag ({@code channel-<id>}); also the notification tag
     * @param sender    the sender's name, shown as the title and next to each message
     * @param body      the message text
     * @param endpoint  the in-app path a tap opens ({@code /messages/<id>})
     * @param messageId the FCM message id, passed on a tap the way FCM's own notifications do
     * @param timestamp when the message was sent, in ms
     * @param avatar    the sender's photo as a square ({@link Avatars#load}), or null to show none
     */
    public static Notification show(
            Context context,
            String tag,
            String sender,
            String body,
            @Nullable String endpoint,
            @Nullable String messageId,
            long timestamp,
            @Nullable Bitmap avatar) {
        ensureChannel(context);
        NotificationManager manager =
                (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);

        NotificationCompat.MessagingStyle style = findStyle(manager, tag);
        if (style == null) {
            Person self = new Person.Builder()
                    .setName(context.getString(R.string.messages_self_name))
                    .build();
            style = new NotificationCompat.MessagingStyle(self);
        }
        style.setGroupConversation(false);
        IconCompat photo = avatar != null
                ? IconCompat.createWithAdaptiveBitmap(Avatars.adaptive(avatar))
                : null;
        Person.Builder fromBuilder = new Person.Builder().setName(sender).setKey(tag);
        if (photo != null) fromBuilder.setIcon(photo);
        Person from = fromBuilder.build();
        style.addMessage(new NotificationCompat.MessagingStyle.Message(body, timestamp, from));

        Intent open = openIntent(context, tag, endpoint, messageId);
        ShortcutInfoCompat shortcut = publishShortcut(context, tag, sender, from, photo, open);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_compass)
                .setColor(ContextCompat.getColor(context, R.color.ic_notification_color))
                .setContentTitle(sender)
                .setContentText(body)
                .setStyle(style)
                .setCategory(NotificationCompat.CATEGORY_MESSAGE)
                // Heads-up below Android 8, where there are no channels.
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setDefaults(NotificationCompat.DEFAULT_ALL)
                .setWhen(timestamp)
                .setShowWhen(true)
                .setAutoCancel(true)
                .setContentIntent(contentIntent(context, tag, open));
        Bundle marker = new Bundle();
        marker.putLong(EXTRA_POSTED_AT, SystemClock.elapsedRealtimeNanos());
        builder.addExtras(marker);
        // Sets the shortcut id and locus id, which make it a conversation notification (Android 11+).
        if (shortcut != null) builder.setShortcutInfo(shortcut);
        // Below Android 11 there are no conversation notifications: the photo shows as the large icon.
        // From 11 it would show twice, the conversation layout already drawing the sender's photo.
        if (avatar != null && Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
            builder.setLargeIcon(Avatars.circle(avatar));
        }
        Notification notification = builder.build();

        manager.notify(tag, NOTIFICATION_ID, notification);
        awaitPosted(manager, tag, notification.extras.getLong(EXTRA_POSTED_AT));
        return notification;
    }

    /**
     * Waits, up to {@link #POST_WAIT_MS}, until the notification just posted is listed as active, so
     * the next message of the conversation appends to it. Runs on the messaging service's background
     * thread.
     */
    private static void awaitPosted(NotificationManager manager, String tag, long postedAt) {
        long deadline = SystemClock.elapsedRealtime() + POST_WAIT_MS;
        while (SystemClock.elapsedRealtime() < deadline) {
            try {
                for (StatusBarNotification sbn : manager.getActiveNotifications()) {
                    if (sbn.getId() == NOTIFICATION_ID
                            && tag.equals(sbn.getTag())
                            && sbn.getNotification().extras.getLong(EXTRA_POSTED_AT) == postedAt) {
                        return;
                    }
                }
                Thread.sleep(50);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return;
            } catch (RuntimeException e) {
                return;
            }
        }
    }

    /** The messaging style of the conversation's notification if one is showing, else null. */
    @Nullable
    static NotificationCompat.MessagingStyle findStyle(NotificationManager manager, String tag) {
        StatusBarNotification[] active;
        try {
            active = manager.getActiveNotifications();
        } catch (RuntimeException e) {
            return null;
        }
        if (active == null) return null;
        for (StatusBarNotification sbn : active) {
            if (sbn.getId() == NOTIFICATION_ID && tag.equals(sbn.getTag())) {
                return NotificationCompat.MessagingStyle.extractMessagingStyleFromNotification(
                        sbn.getNotification());
            }
        }
        return null;
    }

    /**
     * Publishes the conversation's long-lived shortcut, or updates it with the sender's current name
     * and photo. Returns null if the system refuses it; the notification is then a plain one.
     * Pushing a shortcut past the launcher's limit drops the least recently used one.
     */
    @Nullable
    static ShortcutInfoCompat publishShortcut(
            Context context,
            String tag,
            String sender,
            Person person,
            @Nullable IconCompat photo,
            Intent open) {
        ShortcutInfoCompat shortcut = new ShortcutInfoCompat.Builder(context, tag)
                .setShortLabel(sender)
                .setLongLived(true)
                .setPerson(person)
                .setLocusId(new LocusIdCompat(tag))
                .setIcon(photo != null
                        ? photo
                        : IconCompat.createWithResource(context, R.mipmap.ic_launcher))
                .setIntent(open)
                .build();
        try {
            ShortcutManagerCompat.pushDynamicShortcut(context, shortcut);
            return shortcut;
        } catch (RuntimeException e) {
            Log.w("CompassApp", "Could not publish the conversation shortcut", e);
            return null;
        }
    }

    /**
     * Removes every conversation shortcut and cached photo, so the next member to use this phone does
     * not see the previous one's conversations on the app icon, in the share sheet or among the
     * conversations in the system settings. Called at sign-out through {@code AndroidBridge}.
     */
    public static void clearConversations(Context context) {
        try {
            List<String> ids = new ArrayList<>();
            for (ShortcutInfoCompat s : ShortcutManagerCompat.getShortcuts(
                    context,
                    ShortcutManagerCompat.FLAG_MATCH_DYNAMIC | ShortcutManagerCompat.FLAG_MATCH_CACHED)) {
                ids.add(s.getId());
            }
            // Also removes them from the cache Android keeps of conversations it has shown.
            if (!ids.isEmpty()) ShortcutManagerCompat.removeLongLivedShortcuts(context, ids);
            ShortcutManagerCompat.removeAllDynamicShortcuts(context);
        } catch (RuntimeException e) {
            Log.w("CompassApp", "Could not remove the conversation shortcuts", e);
        }
        Avatars.clear(context);
    }

    /**
     * Opens the app the way a tap on an FCM notification does: the launch intent with
     * {@code google.message_id} and the data as string extras. The push plugin turns any intent
     * carrying {@code google.message_id} into {@code pushNotificationActionPerformed}, and
     * {@code web/lib/service/native-push.ts} navigates to {@code data.endpoint}. The conversation's
     * shortcut opens the same intent, so it too lands on the conversation.
     */
    private static Intent openIntent(
            Context context, String tag, @Nullable String endpoint, @Nullable String messageId) {
        Intent intent = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        if (intent == null) intent = new Intent(context, MainActivity.class);
        // A shortcut's intent needs an action; the launch intent has ACTION_MAIN.
        if (intent.getAction() == null) intent.setAction(Intent.ACTION_MAIN);
        intent.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        intent.putExtra("google.message_id", messageId != null ? messageId : tag);
        if (endpoint != null) intent.putExtra("endpoint", endpoint);
        intent.putExtra("tag", tag);
        return intent;
    }

    private static PendingIntent contentIntent(Context context, String tag, Intent open) {
        // One request code per conversation, so each notification keeps its own extras.
        return PendingIntent.getActivity(
                context,
                tag.hashCode(),
                open,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    /**
     * Whether the app is on screen, by the same test FCM uses before it displays a notification
     * message: the screen is unlocked and this process is the foreground one. Nothing is posted then,
     * as with every other push: the unread badge in the app updates live.
     */
    public static boolean isAppInForeground(Context context) {
        KeyguardManager keyguard = (KeyguardManager) context.getSystemService(Context.KEYGUARD_SERVICE);
        if (keyguard != null && keyguard.isKeyguardLocked()) return false;
        ActivityManager am = (ActivityManager) context.getSystemService(Context.ACTIVITY_SERVICE);
        if (am == null) return false;
        List<ActivityManager.RunningAppProcessInfo> processes = am.getRunningAppProcesses();
        if (processes == null) return false;
        int pid = Process.myPid();
        for (ActivityManager.RunningAppProcessInfo process : processes) {
            if (process.pid == pid) {
                return process.importance
                        == ActivityManager.RunningAppProcessInfo.IMPORTANCE_FOREGROUND;
            }
        }
        return false;
    }
}
