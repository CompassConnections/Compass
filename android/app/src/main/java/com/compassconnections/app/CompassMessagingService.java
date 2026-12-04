package com.compassconnections.app;

import android.graphics.Bitmap;
import android.util.Log;

import androidx.annotation.NonNull;

import com.capacitorjs.plugins.pushnotifications.MessagingService;
import com.google.firebase.messaging.RemoteMessage;

import java.util.Map;

/**
 * Receives every FCM message in place of the push plugin's own service, which the manifest removes,
 * so exactly one service handles them. Calling {@code super} keeps the plugin working
 * ({@code pushNotificationReceived} and token refreshes reach the JS side as before).
 *
 * <p>On top of that it draws message notifications: the server sends a private message to this build
 * as a data-only push marked {@code style=messaging}, which FCM does not display, and this appends it
 * to its conversation's notification. See {@link MessageNotifications} and docs/push-notifications.md.
 * All other pushes are notification messages that FCM displays itself, as before.
 */
public class CompassMessagingService extends MessagingService {

    private static final String TAG = "CompassApp";

    @Override
    public void onMessageReceived(@NonNull RemoteMessage remoteMessage) {
        super.onMessageReceived(remoteMessage);

        Map<String, String> data = remoteMessage.getData();
        if (!MessageNotifications.STYLE_MESSAGING.equals(data.get("style"))) return;

        String tag = data.get("tag");
        String title = data.get("title");
        String body = data.get("body");
        if (tag == null || title == null || body == null) {
            Log.w(TAG, "Message push without tag, title or body");
            return;
        }
        // As with every other push, nothing is shown while the app is on screen.
        if (MessageNotifications.isAppInForeground(this)) return;

        long sentTime = remoteMessage.getSentTime();
        // Waits up to a few seconds for the sender's photo; without it the message shows anyway.
        Bitmap avatar = Avatars.load(this, data.get("avatar"));
        try {
            MessageNotifications.show(
                    this,
                    tag,
                    title,
                    body,
                    data.get("endpoint"),
                    remoteMessage.getMessageId(),
                    sentTime > 0 ? sentTime : System.currentTimeMillis(),
                    avatar,
                    // The notification's actions (docs/push-notifications.md): Reply with this token,
                    // View profile on the first message of a conversation. Absent, no such action.
                    data.get("replyToken"),
                    data.get("profilePath"));
        } catch (RuntimeException e) {
            Log.e(TAG, "Failed to show message notification", e);
        }
    }
}
