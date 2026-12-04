package com.compassconnections.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.util.Log;

import androidx.core.app.RemoteInput;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Receives the Reply action of a message notification ({@link MessageNotifications}): the text typed
 * in the notification, which it sends with the push's reply token ({@link NotificationReplies}), then
 * updates the notification. Android shows a spinner on the reply until the notification is posted
 * again, so it is always posted again: with the reply appended as the member's own message once sent,
 * or with the text kept and marked as not sent. Not exported: only the notification's own
 * PendingIntent reaches it. See docs/push-notifications.md, "Replying from the notification".
 */
public class NotificationReplyReceiver extends BroadcastReceiver {

    private static final String TAG = "CompassApp";

    static final String ACTION_REPLY = "com.compassconnections.app.action.REPLY";
    static final String KEY_TEXT = "compass.reply_text";
    static final String EXTRA_TAG = "compass.tag";
    static final String EXTRA_TOKEN = "compass.reply_token";
    static final String EXTRA_SENDER = "compass.sender";
    static final String EXTRA_ENDPOINT = "compass.endpoint";
    static final String EXTRA_MESSAGE_ID = "compass.message_id";

    private static final ExecutorService WORK = Executors.newSingleThreadExecutor();

    @Override
    public void onReceive(Context context, Intent intent) {
        if (!ACTION_REPLY.equals(intent.getAction())) return;
        String tag = intent.getStringExtra(EXTRA_TAG);
        if (tag == null) return;
        Bundle results = RemoteInput.getResultsFromIntent(intent);
        CharSequence typed = results != null ? results.getCharSequence(KEY_TEXT) : null;
        String text = typed != null ? typed.toString().trim() : "";
        String token = intent.getStringExtra(EXTRA_TOKEN);
        Context app = context.getApplicationContext();
        MessageNotifications.State fallback = new MessageNotifications.State(
                intent.getStringExtra(EXTRA_ENDPOINT),
                intent.getStringExtra(EXTRA_MESSAGE_ID),
                token,
                null);
        String sender = intent.getStringExtra(EXTRA_SENDER);

        PendingResult pending = goAsync();
        WORK.execute(() -> {
            try {
                if (text.isEmpty() || token == null) {
                    // Nothing to send: only stop the spinner.
                    MessageNotifications.refresh(app, tag);
                    return;
                }
                NotificationReplies.Outcome outcome = NotificationReplies.send(app, token, text);
                MessageNotifications.showReply(app, tag, text, outcome, fallback, sender);
            } catch (RuntimeException e) {
                Log.e(TAG, "Failed to handle a notification reply", e);
                try {
                    if (!text.isEmpty()) {
                        MessageNotifications.showReply(app, tag, text,
                                NotificationReplies.Outcome.UNCONFIRMED, fallback, sender);
                    }
                } catch (RuntimeException ignored) {
                    // Nothing more can be done from here.
                }
            } finally {
                pending.finish();
            }
        });
    }
}
