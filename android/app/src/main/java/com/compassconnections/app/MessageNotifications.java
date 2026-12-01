package com.compassconnections.app;

import android.app.ActivityManager;
import android.app.KeyguardManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Process;
import android.service.notification.StatusBarNotification;

import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import androidx.core.app.Person;
import androidx.core.content.ContextCompat;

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
     */
    public static Notification show(
            Context context,
            String tag,
            String sender,
            String body,
            @Nullable String endpoint,
            @Nullable String messageId,
            long timestamp) {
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
        Person from = new Person.Builder().setName(sender).setKey(tag).build();
        style.addMessage(new NotificationCompat.MessagingStyle.Message(body, timestamp, from));

        Notification notification = new NotificationCompat.Builder(context, CHANNEL_ID)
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
                .setContentIntent(contentIntent(context, tag, endpoint, messageId))
                .build();

        manager.notify(tag, NOTIFICATION_ID, notification);
        return notification;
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
     * Opens the app the way a tap on an FCM notification does: the launch intent with
     * {@code google.message_id} and the data as string extras. The push plugin turns any intent
     * carrying {@code google.message_id} into {@code pushNotificationActionPerformed}, and
     * {@code web/lib/service/native-push.ts} navigates to {@code data.endpoint}.
     */
    private static PendingIntent contentIntent(
            Context context, String tag, @Nullable String endpoint, @Nullable String messageId) {
        Intent intent = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        if (intent == null) intent = new Intent(context, MainActivity.class);
        intent.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        intent.putExtra("google.message_id", messageId != null ? messageId : tag);
        if (endpoint != null) intent.putExtra("endpoint", endpoint);
        intent.putExtra("tag", tag);
        // One request code per conversation, so each notification keeps its own extras.
        return PendingIntent.getActivity(
                context,
                tag.hashCode(),
                intent,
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
