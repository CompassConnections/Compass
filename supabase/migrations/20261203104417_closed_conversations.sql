-- Closed conversations and the kind decline (docs/closed-conversations.md, docs/reply-rates.md §4 B).
--
-- Closing a 1:1 conversation needs no column of its own: it is the member's existing status 'left'.
-- What is new is what the receiver of a first message is shown beside it, and a marker on the decline:
--
-- - `opener_review_passed`: true when the model review approved the channel's first message in
--   'enforce' mode. Null for every other case (staff, no verdict, shadow mode, a flag, a group, a
--   channel opened before this column), which the conversation page reads as "say nothing".
-- - `short_no_welcome`: the sender ticked "Tell {name} a short "no" is a fine answer" on the first
--   message. Null when the client did not say (an old build), shown as the general line.
-- - `private_user_messages.kind`: 'decline' for a message sent through "Not for me", so declines can be
--   counted and drawn without reading any text. Null for every other message.
--
-- All three tables have row level security on and no policy, so the anon key reads none of this.
alter table private_user_message_channels
  add column if not exists opener_review_passed boolean,
  add column if not exists short_no_welcome boolean;

alter table private_user_messages
  add column if not exists kind text;

alter table private_user_messages
  add constraint private_user_messages_kind_check check (kind is null or kind in ('decline'));
