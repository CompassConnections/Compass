package com.compassconnections.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.os.Build;
import android.service.notification.StatusBarNotification;

import androidx.core.app.NotificationCompat;
import androidx.core.app.RemoteInput;
import androidx.core.content.pm.ShortcutInfoCompat;
import androidx.core.content.pm.ShortcutManagerCompat;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;

import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;

import java.util.List;

/**
 * Message notifications stack per conversation: a second message of a conversation is appended to its
 * notification, and another conversation gets a notification of its own. They carry a Reply action
 * when the push had a reply token, and View profile when it had a profile path (the first message).
 */
@RunWith(AndroidJUnit4.class)
public class MessageNotificationsTest {

    private Context context;
    private NotificationManager manager;

    @Before
    public void setUp() {
        context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        // POST_NOTIFICATIONS is a runtime permission from Android 13; without it notify() drops
        // the notification silently.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            InstrumentationRegistry.getInstrumentation().getUiAutomation()
                    .grantRuntimePermission(context.getPackageName(),
                            android.Manifest.permission.POST_NOTIFICATIONS);
        }
        manager.cancelAll();
        MessageNotifications.clearConversations(context);
    }

    @After
    public void tearDown() {
        if (!Boolean.parseBoolean(InstrumentationRegistry.getArguments().getString("keepNotifications"))) {
            manager.cancelAll();
            MessageNotifications.clearConversations(context);
        }
    }

    @Test
    public void appendsMessagesOfOneConversationAndKeepsConversationsApart() throws Exception {
        long now = System.currentTimeMillis();
        MessageNotifications.show(context, "channel-1", "Alice", "Hi! I loved your profile.",
                "/messages/1", "m1", now - 60_000, null);
        MessageNotifications.show(context, "channel-2", "Bob", "Are you free on Saturday?",
                "/messages/2", "m2", now - 30_000, null);
        MessageNotifications.show(context, "channel-1", "Alice", "Especially the part about hiking.",
                "/messages/1", "m3", now, null);

        List<NotificationCompat.MessagingStyle.Message> first = messagesOf("channel-1");
        assertEquals(2, first.size());
        assertEquals("Hi! I loved your profile.", first.get(0).getText().toString());
        assertEquals("Especially the part about hiking.", first.get(1).getText().toString());
        assertEquals("Alice", first.get(1).getPerson().getName().toString());

        List<NotificationCompat.MessagingStyle.Message> second = messagesOf("channel-2");
        assertEquals(1, second.size());
        assertEquals("Are you free on Saturday?", second.get(0).getText().toString());
    }

    @Test
    public void startsAfreshOnceTheConversationNotificationIsDismissed() throws Exception {
        long now = System.currentTimeMillis();
        MessageNotifications.show(context, "channel-3", "Carol", "First", "/messages/3", "a", now - 1000, null);
        manager.cancel("channel-3", MessageNotifications.NOTIFICATION_ID);
        waitUntilGone("channel-3");
        MessageNotifications.show(context, "channel-3", "Carol", "Second", "/messages/3", "b", now, null);

        List<NotificationCompat.MessagingStyle.Message> messages = messagesOf("channel-3");
        assertEquals(1, messages.size());
        assertEquals("Second", messages.get(0).getText().toString());
    }

    @Test
    public void postsOnTheHighImportanceMessagesChannel() throws Exception {
        MessageNotifications.show(context, "channel-4", "Dan", "Hello", "/messages/4", "c",
                System.currentTimeMillis(), null);
        Notification notification = find("channel-4").getNotification();
        assertEquals(NotificationCompat.CATEGORY_MESSAGE, notification.category);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            assertEquals(MessageNotifications.CHANNEL_ID, notification.getChannelId());
            NotificationChannel channel = manager.getNotificationChannel(MessageNotifications.CHANNEL_ID);
            assertNotNull(channel);
            assertEquals(NotificationManager.IMPORTANCE_HIGH, channel.getImportance());
        }
    }

    @Test
    public void showsTheSendersPhotoAsAConversation() throws Exception {
        Bitmap photo = Bitmap.createBitmap(Avatars.SIZE_PX, Avatars.SIZE_PX, Bitmap.Config.ARGB_8888);
        photo.eraseColor(Color.rgb(200, 120, 80));
        MessageNotifications.show(context, "channel-5", "Erin", "Hello there", "/messages/5", "d",
                System.currentTimeMillis(), photo);

        Notification notification = find("channel-5").getNotification();
        List<NotificationCompat.MessagingStyle.Message> messages = messagesOf("channel-5");
        assertNotNull("no photo on the sender", messages.get(0).getPerson().getIcon());

        // Linked to the conversation's long-lived shortcut, which carries the photo too.
        assertEquals("channel-5", NotificationCompat.getShortcutId(notification));
        ShortcutInfoCompat shortcut = shortcut("channel-5");
        assertNotNull("no conversation shortcut", shortcut);
        assertEquals("Erin", shortcut.getShortLabel().toString());

        // Sign-out removes it.
        MessageNotifications.clearConversations(context);
        assertNull(shortcut("channel-5"));
    }

    @Test
    public void showsAMessageWithoutAPhoto() throws Exception {
        MessageNotifications.show(context, "channel-6", "Finn", "Hi", "/messages/6", "e",
                System.currentTimeMillis(), null);
        assertNull(messagesOf("channel-6").get(0).getPerson().getIcon());
        // Still a conversation, with the app icon on its shortcut.
        assertNotNull(shortcut("channel-6"));
    }

    @Test
    public void hasAReplyActionOnlyWithAReplyToken() throws Exception {
        long now = System.currentTimeMillis();
        MessageNotifications.show(context, "channel-7", "Gina", "Hello", "/messages/7", "f",
                now, null, "v1.token", null);
        Notification withToken = find("channel-7").getNotification();
        assertEquals(1, NotificationCompat.getActionCount(withToken));
        NotificationCompat.Action reply = NotificationCompat.getAction(withToken, 0);
        assertEquals(context.getString(R.string.messages_reply_action), reply.getTitle().toString());
        assertEquals(NotificationCompat.Action.SEMANTIC_ACTION_REPLY, reply.getSemanticAction());
        RemoteInput[] inputs = reply.getRemoteInputs();
        assertNotNull(inputs);
        assertEquals(NotificationReplyReceiver.KEY_TEXT, inputs[0].getResultKey());
        // No machine-made reply chips, ours or the system's.
        assertFalse(reply.getAllowGeneratedReplies());
        assertFalse(NotificationCompat.getAllowSystemGeneratedContextualActions(withToken));

        MessageNotifications.show(context, "channel-8", "Hugo", "Hello", "/messages/8", "g",
                now, null, null, null);
        assertEquals(0, NotificationCompat.getActionCount(find("channel-8").getNotification()));
    }

    @Test
    public void offersTheProfileOnlyWhenThePushNamedIt() throws Exception {
        long now = System.currentTimeMillis();
        MessageNotifications.show(context, "channel-9", "Ines", "Hi, I read your profile", "/messages/9",
                "h", now, null, "v1.token", "/ines");
        Notification notification = find("channel-9").getNotification();
        assertEquals(2, NotificationCompat.getActionCount(notification));
        assertEquals(context.getString(R.string.messages_view_profile_action),
                NotificationCompat.getAction(notification, 1).getTitle().toString());
        // Its own intent: the tap still opens the conversation.
        assertTrue(notification.contentIntent != null);
        assertFalse(notification.contentIntent.equals(NotificationCompat.getAction(notification, 1).actionIntent));

        MessageNotifications.show(context, "channel-10", "Jon", "Hi", "/messages/10", "i",
                now, null, null, "/jon");
        Notification profileOnly = find("channel-10").getNotification();
        assertEquals(1, NotificationCompat.getActionCount(profileOnly));
        assertEquals(context.getString(R.string.messages_view_profile_action),
                NotificationCompat.getAction(profileOnly, 0).getTitle().toString());
    }

    @Test
    public void keepsTheActionsWhenALaterMessageIsAppended() throws Exception {
        long now = System.currentTimeMillis();
        MessageNotifications.show(context, "channel-11", "Kim", "First message", "/messages/11", "j",
                now - 1000, null, "v1.first", "/kim");
        // The next message of the conversation carries no profile path, and here no token either.
        MessageNotifications.show(context, "channel-11", "Kim", "And another", "/messages/11", "k",
                now, null, null, null);

        Notification notification = find("channel-11").getNotification();
        assertEquals(2, messagesOf("channel-11").size());
        assertEquals(2, NotificationCompat.getActionCount(notification));
        assertEquals(context.getString(R.string.messages_reply_action),
                NotificationCompat.getAction(notification, 0).getTitle().toString());
        assertEquals(context.getString(R.string.messages_view_profile_action),
                NotificationCompat.getAction(notification, 1).getTitle().toString());

        // A newer token replaces the kept one.
        MessageNotifications.show(context, "channel-11", "Kim", "Third", "/messages/11", "l",
                now + 1000, null, "v1.second", null);
        assertEquals("v1.second",
                find("channel-11").getNotification().extras.getString("compass.reply_token"));
    }

    @Test
    public void appendsASentReplyAsTheMembersOwnMessageAndKeepsTheActions() throws Exception {
        long now = System.currentTimeMillis();
        MessageNotifications.show(context, "channel-12", "Lea", "Coffee on Sunday?", "/messages/12",
                "m", now, null, "v1.token", "/lea");
        MessageNotifications.showReply(context, "channel-12", "Gladly!",
                NotificationReplies.Outcome.SENT,
                new MessageNotifications.State(null, null, null, null), "Lea");

        List<NotificationCompat.MessagingStyle.Message> messages = waitForMessages("channel-12", 2);
        NotificationCompat.MessagingStyle.Message own = messages.get(1);
        assertEquals("Gladly!", own.getText().toString());
        // A null person is the member themselves.
        assertNull(own.getPerson());
        Notification notification = find("channel-12").getNotification();
        assertEquals("Lea", notification.extras.getCharSequence(Notification.EXTRA_TITLE).toString());
        assertEquals(2, NotificationCompat.getActionCount(notification));
        // Silent: posted again only to show the reply.
        assertTrue((notification.flags & Notification.FLAG_ONLY_ALERT_ONCE) != 0);
    }

    @Test
    public void keepsAReplyThatWasNotSentInTheNotification() throws Exception {
        long now = System.currentTimeMillis();
        MessageNotifications.show(context, "channel-13", "Mia", "Still on?", "/messages/13", "n",
                now, null, "v1.token", null);
        MessageNotifications.showReply(context, "channel-13", "Yes!",
                NotificationReplies.Outcome.REFUSED,
                new MessageNotifications.State(null, null, null, null), "Mia");
        List<NotificationCompat.MessagingStyle.Message> messages = waitForMessages("channel-13", 2);
        assertEquals(context.getString(R.string.messages_reply_not_sent, "Yes!"),
                messages.get(1).getText().toString());
        // A tap still opens the conversation.
        assertNotNull(find("channel-13").getNotification().contentIntent);

        // Dismissed meanwhile: a reply that did not go through brings the notification back.
        manager.cancel("channel-13", MessageNotifications.NOTIFICATION_ID);
        waitUntilGone("channel-13");
        MessageNotifications.showReply(context, "channel-13", "Hello?",
                NotificationReplies.Outcome.UNCONFIRMED,
                new MessageNotifications.State("/messages/13", "n", "v1.token", null), "Mia");
        assertEquals(context.getString(R.string.messages_reply_unconfirmed, "Hello?"),
                messagesOf("channel-13").get(0).getText().toString());

        // ...and a sent one does not.
        manager.cancel("channel-13", MessageNotifications.NOTIFICATION_ID);
        waitUntilGone("channel-13");
        assertNull(MessageNotifications.showReply(context, "channel-13", "Fine",
                NotificationReplies.Outcome.SENT,
                new MessageNotifications.State("/messages/13", "n", "v1.token", null), "Mia"));
    }

    @Test
    public void signOutRemovesTheConversationNotifications() throws Exception {
        MessageNotifications.show(context, "channel-14", "Noa", "Hi", "/messages/14", "o",
                System.currentTimeMillis(), null, "v1.token", "/noa");
        find("channel-14");
        MessageNotifications.clearConversations(context);
        waitUntilGone("channel-14");
    }

    @Test
    public void talksToTheProdApiFromABundledBuild() {
        // A test build has no dev server in its Capacitor config.
        String base = NotificationReplies.apiBase(context);
        assertTrue(base, base.equals(NotificationReplies.PROD_API) || base.endsWith(":8088"));
    }

    /** The re-post after a reply is asynchronous too, so the message list is polled briefly. */
    private List<NotificationCompat.MessagingStyle.Message> waitForMessages(String tag, int count)
            throws Exception {
        List<NotificationCompat.MessagingStyle.Message> messages = messagesOf(tag);
        for (int i = 0; i < 50 && messages.size() < count; i++) {
            Thread.sleep(100);
            messages = messagesOf(tag);
        }
        assertEquals(count, messages.size());
        return messages;
    }

    private ShortcutInfoCompat shortcut(String id) {
        for (ShortcutInfoCompat s : ShortcutManagerCompat.getShortcuts(
                context, ShortcutManagerCompat.FLAG_MATCH_DYNAMIC)) {
            if (id.equals(s.getId())) return s;
        }
        return null;
    }

    private List<NotificationCompat.MessagingStyle.Message> messagesOf(String tag) throws Exception {
        NotificationCompat.MessagingStyle style =
                NotificationCompat.MessagingStyle.extractMessagingStyleFromNotification(
                        find(tag).getNotification());
        assertNotNull("no messaging style on " + tag, style);
        return style.getMessages();
    }

    /** notify() is asynchronous, so the active list is polled briefly. */
    private StatusBarNotification find(String tag) throws Exception {
        for (int i = 0; i < 50; i++) {
            for (StatusBarNotification sbn : manager.getActiveNotifications()) {
                if (tag.equals(sbn.getTag()) && sbn.getId() == MessageNotifications.NOTIFICATION_ID) {
                    return sbn;
                }
            }
            Thread.sleep(100);
        }
        throw new AssertionError("no active notification tagged " + tag);
    }

    private void waitUntilGone(String tag) throws Exception {
        for (int i = 0; i < 50; i++) {
            boolean present = false;
            for (StatusBarNotification sbn : manager.getActiveNotifications()) {
                if (tag.equals(sbn.getTag())) present = true;
            }
            if (!present) return;
            Thread.sleep(100);
        }
        throw new AssertionError("notification tagged " + tag + " still showing");
    }
}
