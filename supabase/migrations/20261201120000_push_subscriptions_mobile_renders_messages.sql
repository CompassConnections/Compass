-- Whether the app behind a mobile push token draws message notifications itself. Android builds that
-- do get message pushes as data-only FCM messages and stack each conversation's messages in one
-- notification; every other token (older Android builds, iOS) keeps getting notification messages,
-- since an older Android build shows nothing for a data-only push. Saved by save-subscription-mobile
-- on each app launch, so an updated app flips its existing row. See docs/push-notifications.md.
alter table push_subscriptions_mobile
    add column if not exists renders_message_notifications boolean not null default false;
