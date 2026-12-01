package com.compassconnections.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.os.Build;
import android.service.notification.StatusBarNotification;

import androidx.core.app.NotificationCompat;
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
 * notification, and another conversation gets a notification of its own.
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
