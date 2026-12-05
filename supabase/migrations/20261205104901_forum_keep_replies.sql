-- A deleted account's forum replies stay, without an author, as its threads do (docs/forum.md §7,
-- Martin, 2026-12-05: "Keep the replies"). The first forum migration took them with the account.
--
-- Nothing that names the member is stored on a forum row: the author is read from `users` at read
-- time, so once the account is gone the reply is shown as from a deleted account. The member's
-- subscriptions to threads still go with the account (`forum_subscriptions` cascades).

alter table forum_replies alter column user_id drop not null;

alter table forum_replies drop constraint if exists forum_replies_user_id_fkey;

alter table forum_replies
  add constraint forum_replies_user_id_fkey
  foreign key (user_id) references users (id) on delete set null;
