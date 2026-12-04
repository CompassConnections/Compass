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
import androidx.core.app.RemoteInput;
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
 *
 * <p>Two actions, when the push carried what they need (docs/push-notifications.md, "Replying from the
 * notification"): Reply, with the push's reply token, which {@link NotificationReplyReceiver} sends
 * without opening the app; and View profile on the first message of a conversation, which opens the
 * app on the sender's profile. The notification is posted again for every message, so what they
 * need is kept in its extras ({@link State}) and read back each time.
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

    /** The conversation's {@link State}, kept in the notification's extras across re-posts. */
    private static final String EXTRA_ENDPOINT = "compass.endpoint";
    private static final String EXTRA_MESSAGE_ID = "compass.message_id";
    private static final String EXTRA_REPLY_TOKEN = "compass.reply_token";
    private static final String EXTRA_PROFILE_PATH = "compass.profile_path";

    /** The tags of conversation notifications ({@code messageNotificationTag} in common/notifications). */
    private static final String TAG_PREFIX = "channel-";

    /**
     * What a conversation's notification needs beyond its messages, kept in its extras so a later
     * message, or the answer to a reply, posts it again with the same actions.
     */
    static final class State {
        @Nullable final String endpoint;
        @Nullable final String messageId;
        /** The latest reply token the server sent; the Reply action shows only with one. */
        @Nullable final String replyToken;
        /** The sender's profile, sent with the first message only; View profile shows with one. */
        @Nullable final String profilePath;

        State(@Nullable String endpoint, @Nullable String messageId,
              @Nullable String replyToken, @Nullable String profilePath) {
            this.endpoint = endpoint;
            this.messageId = messageId;
            this.replyToken = replyToken;
            this.profilePath = profilePath;
        }

        /** This state, where a value is missing taking the one kept on {@code previous}. */
        State orKept(@Nullable Notification previous) {
            if (previous == null) return this;
            Bundle kept = previous.extras;
            return new State(
                    endpoint != null ? endpoint : kept.getString(EXTRA_ENDPOINT),
                    messageId != null ? messageId : kept.getString(EXTRA_MESSAGE_ID),
                    replyToken != null ? replyToken : kept.getString(EXTRA_REPLY_TOKEN),
                    profilePath != null ? profilePath : kept.getString(EXTRA_PROFILE_PATH));
        }

        void putInto(Bundle extras) {
            extras.putString(EXTRA_ENDPOINT, endpoint);
            extras.putString(EXTRA_MESSAGE_ID, messageId);
            extras.putString(EXTRA_REPLY_TOKEN, replyToken);
            extras.putString(EXTRA_PROFILE_PATH, profilePath);
        }
    }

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
        return show(context, tag, sender, body, endpoint, messageId, timestamp, avatar, null, null);
    }

    /**
     * {@link #show}, with the notification's actions.
     *
     * @param replyToken  the push's reply token: the notification gets a Reply action. Without one,
     *                    the token of the notification showing is kept, if it has one
     * @param profilePath the sender's profile ({@code /<username>}), sent with the first message of a
     *                    conversation: the notification gets a View profile action, kept for the
     *                    messages after it
     */
    public static Notification show(
            Context context,
            String tag,
            String sender,
            String body,
            @Nullable String endpoint,
            @Nullable String messageId,
            long timestamp,
            @Nullable Bitmap avatar,
            @Nullable String replyToken,
            @Nullable String profilePath) {
        ensureChannel(context);
        NotificationManager manager =
                (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);

        Notification previous = findActive(manager, tag);
        NotificationCompat.MessagingStyle style = previous != null
                ? NotificationCompat.MessagingStyle.extractMessagingStyleFromNotification(previous)
                : null;
        if (style == null) style = new NotificationCompat.MessagingStyle(self(context));
        style.setGroupConversation(false);
        IconCompat photo = avatar != null
                ? IconCompat.createWithAdaptiveBitmap(Avatars.adaptive(avatar))
                : null;
        Person.Builder fromBuilder = new Person.Builder().setName(sender).setKey(tag);
        if (photo != null) fromBuilder.setIcon(photo);
        Person from = fromBuilder.build();
        style.addMessage(new NotificationCompat.MessagingStyle.Message(body, timestamp, from));

        // The profile path and the reply token of the first message stay with the messages after it.
        State state = new State(endpoint, messageId, replyToken, profilePath).orKept(previous);
        Intent open = openIntent(context, tag, state.endpoint, state.messageId);
        ShortcutInfoCompat shortcut = publishShortcut(context, tag, sender, from, photo, open);

        NotificationCompat.Builder builder =
                builder(context, tag, sender, body, style, timestamp, state, open)
                        .setDefaults(NotificationCompat.DEFAULT_ALL);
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
     * Posts the conversation's notification again with the member's reply appended, as their own
     * message, once {@link NotificationReplyReceiver} knows what came of it. Always silent (it does
     * not sound or show as a heads-up again), and it stops the spinner Android shows on the reply.
     *
     * <p>A reply that was not sent keeps its text in the notification, marked "Not sent" (refused by
     * the API) or "May not have been sent" (no answer in time), and a tap still opens the
     * conversation, where it can be written again. If the notification was dismissed meanwhile, a sent
     * reply posts nothing, and one that was not sent posts the conversation's notification again so
     * the text is not lost.
     *
     * @param fallback what to use when no notification of the conversation is showing
     * @param sender   its title then
     */
    public static Notification showReply(
            Context context,
            String tag,
            CharSequence text,
            NotificationReplies.Outcome outcome,
            State fallback,
            @Nullable CharSequence sender) {
        ensureChannel(context);
        NotificationManager manager =
                (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        Notification previous = findActive(manager, tag);
        if (previous == null && outcome == NotificationReplies.Outcome.SENT) return null;

        CharSequence shown;
        switch (outcome) {
            case SENT:
                shown = text;
                break;
            case REFUSED:
                shown = context.getString(R.string.messages_reply_not_sent, text);
                break;
            default:
                shown = context.getString(R.string.messages_reply_unconfirmed, text);
                break;
        }
        return repost(context, manager, tag, previous, fallback, sender, shown);
    }

    /**
     * Posts the conversation's notification again unchanged, which stops the spinner of a reply that
     * had nothing to send.
     */
    public static void refresh(Context context, String tag) {
        NotificationManager manager =
                (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        Notification previous = findActive(manager, tag);
        if (previous == null) return;
        repost(context, manager, tag, previous, new State(null, null, null, null), null, null);
    }

    /** {@link #showReply} and {@link #refresh}: the notification showing, plus one message of the member's. */
    private static Notification repost(
            Context context,
            NotificationManager manager,
            String tag,
            @Nullable Notification previous,
            State fallback,
            @Nullable CharSequence sender,
            @Nullable CharSequence ownMessage) {
        NotificationCompat.MessagingStyle style = previous != null
                ? NotificationCompat.MessagingStyle.extractMessagingStyleFromNotification(previous)
                : null;
        if (style == null) style = new NotificationCompat.MessagingStyle(self(context));
        style.setGroupConversation(false);
        long now = System.currentTimeMillis();
        CharSequence text = ownMessage;
        if (ownMessage != null) {
            // A null person is the member themselves: drawn as "You", on their side of the conversation.
            style.addMessage(new NotificationCompat.MessagingStyle.Message(ownMessage, now, (Person) null));
        } else if (previous != null) {
            text = previous.extras.getCharSequence(Notification.EXTRA_TEXT);
        }

        State state = previous != null
                ? new State(null, null, null, null).orKept(previous)
                : fallback;
        CharSequence title = previous != null
                ? previous.extras.getCharSequence(Notification.EXTRA_TITLE)
                : null;
        if (title == null) title = sender != null ? sender : context.getString(R.string.app_name);
        Intent open = openIntent(context, tag, state.endpoint, state.messageId);

        NotificationCompat.Builder builder = builder(context, tag, title, text, style,
                previous != null && ownMessage == null ? previous.when : now, state, open)
                // The notification is showing: no sound, vibration or heads-up for the update.
                .setOnlyAlertOnce(true);
        // The same conversation layout and photo as before, without publishing the shortcut again.
        String shortcutId = previous != null ? NotificationCompat.getShortcutId(previous) : null;
        if (shortcutId != null) {
            builder.setShortcutId(shortcutId);
            builder.setLocusId(new LocusIdCompat(shortcutId));
        }
        if (previous != null && previous.getLargeIcon() != null
                && Build.VERSION.SDK_INT < Build.VERSION_CODES.R) {
            builder.setLargeIcon(previous.getLargeIcon());
        }
        Notification notification = builder.build();
        manager.notify(tag, NOTIFICATION_ID, notification);
        return notification;
    }

    /** What every post of a conversation's notification has in common, actions included. */
    private static NotificationCompat.Builder builder(
            Context context,
            String tag,
            CharSequence title,
            @Nullable CharSequence text,
            NotificationCompat.MessagingStyle style,
            long when,
            State state,
            Intent open) {
        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_stat_compass)
                .setColor(ContextCompat.getColor(context, R.color.ic_notification_color))
                .setContentTitle(title)
                .setContentText(text)
                .setStyle(style)
                .setCategory(NotificationCompat.CATEGORY_MESSAGE)
                // Heads-up below Android 8, where there are no channels.
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setWhen(when)
                .setShowWhen(true)
                .setAutoCancel(true)
                .setContentIntent(contentIntent(context, tag, open))
                // No suggested replies or actions from the system (Android 10+): only ours.
                .setAllowSystemGeneratedContextualActions(false);
        Bundle extras = new Bundle();
        extras.putLong(EXTRA_POSTED_AT, SystemClock.elapsedRealtimeNanos());
        state.putInto(extras);
        builder.addExtras(extras);
        if (state.replyToken != null) {
            builder.addAction(replyAction(context, tag, title, state));
        }
        if (state.profilePath != null) {
            builder.addAction(profileAction(context, tag, state));
        }
        return builder;
    }

    /**
     * Reply: a text field in the notification, sent by {@link NotificationReplyReceiver}. Its intent is
     * mutable, which Android 12+ requires for the typed text to be added to it, and explicit (the
     * receiver is not exported). One request code per conversation, so each carries its own token.
     */
    private static NotificationCompat.Action replyAction(
            Context context, String tag, CharSequence title, State state) {
        Intent intent = new Intent(context, NotificationReplyReceiver.class)
                .setAction(NotificationReplyReceiver.ACTION_REPLY)
                .putExtra(NotificationReplyReceiver.EXTRA_TAG, tag)
                .putExtra(NotificationReplyReceiver.EXTRA_TOKEN, state.replyToken)
                .putExtra(NotificationReplyReceiver.EXTRA_SENDER, title.toString())
                .putExtra(NotificationReplyReceiver.EXTRA_ENDPOINT, state.endpoint)
                .putExtra(NotificationReplyReceiver.EXTRA_MESSAGE_ID, state.messageId);
        PendingIntent pending = PendingIntent.getBroadcast(
                context, replyRequestCode(tag), intent, replyIntentFlags());
        RemoteInput input = new RemoteInput.Builder(NotificationReplyReceiver.KEY_TEXT)
                .setLabel(context.getString(R.string.messages_reply_label))
                .build();
        return new NotificationCompat.Action.Builder(
                android.R.drawable.ic_menu_send,
                context.getString(R.string.messages_reply_action),
                pending)
                .addRemoteInput(input)
                // On by default in androidx.core: suggested replies under the field. None wanted.
                .setAllowGeneratedReplies(false)
                .setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_REPLY)
                .setShowsUserInterface(false)
                .build();
    }

    /**
     * View profile: opens the app on the sender's profile, the way a tap opens the conversation
     * ({@link #openIntent} with the profile as the endpoint). Its own request code, so it does not
     * replace the tap's intent.
     */
    private static NotificationCompat.Action profileAction(Context context, String tag, State state) {
        Intent open = openIntent(context, tag, state.profilePath, state.messageId);
        PendingIntent pending = PendingIntent.getActivity(
                context,
                profileRequestCode(tag),
                open,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        return new NotificationCompat.Action.Builder(
                android.R.drawable.ic_menu_info_details,
                context.getString(R.string.messages_view_profile_action),
                pending)
                .setAllowGeneratedReplies(false)
                .setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_NONE)
                .build();
    }

    private static int replyRequestCode(String tag) {
        return ("reply:" + tag).hashCode();
    }

    private static int profileRequestCode(String tag) {
        return ("profile:" + tag).hashCode();
    }

    private static int replyIntentFlags() {
        int mutable = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? PendingIntent.FLAG_MUTABLE : 0;
        return mutable | PendingIntent.FLAG_UPDATE_CURRENT;
    }

    /** The member, in whose name {@link NotificationCompat.MessagingStyle} draws their replies. */
    private static Person self(Context context) {
        return new Person.Builder()
                .setName(context.getString(R.string.messages_self_name))
                .build();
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
        Notification active = findActive(manager, tag);
        return active != null
                ? NotificationCompat.MessagingStyle.extractMessagingStyleFromNotification(active)
                : null;
    }

    /** The conversation's notification if one is showing, else null. */
    @Nullable
    static Notification findActive(NotificationManager manager, String tag) {
        StatusBarNotification[] active;
        try {
            active = manager.getActiveNotifications();
        } catch (RuntimeException e) {
            return null;
        }
        if (active == null) return null;
        for (StatusBarNotification sbn : active) {
            if (sbn.getId() == NOTIFICATION_ID && tag.equals(sbn.getTag())) {
                return sbn.getNotification();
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
     *
     * <p>Also removes the conversations' notifications and cancels their Reply and View profile
     * intents: the previous member's messages, and a Reply that would answer in their name (its token
     * is refused by the server once sign-out deleted the device's subscription, but it is not left to
     * that).
     */
    public static void clearConversations(Context context) {
        cancelConversationNotifications(context);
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

    private static void cancelConversationNotifications(Context context) {
        try {
            NotificationManager manager =
                    (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            StatusBarNotification[] active = manager.getActiveNotifications();
            if (active == null) return;
            for (StatusBarNotification sbn : active) {
                String tag = sbn.getTag();
                if (sbn.getId() != NOTIFICATION_ID || tag == null || !tag.startsWith(TAG_PREFIX)) {
                    continue;
                }
                PendingIntent reply = PendingIntent.getBroadcast(
                        context,
                        replyRequestCode(tag),
                        new Intent(context, NotificationReplyReceiver.class)
                                .setAction(NotificationReplyReceiver.ACTION_REPLY),
                        replyIntentFlags() | PendingIntent.FLAG_NO_CREATE);
                if (reply != null) reply.cancel();
                manager.cancel(tag, NOTIFICATION_ID);
            }
        } catch (RuntimeException e) {
            Log.w("CompassApp", "Could not remove the message notifications", e);
        }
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
