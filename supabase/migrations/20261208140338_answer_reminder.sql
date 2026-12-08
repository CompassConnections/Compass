-- The one reminder about an unanswered first message (docs/waiting-answers.md, docs/reply-rates.md §4 A3).
--
-- Three days after a first message in a 1:1 conversation, the member it was written to is told once,
-- by email and push, that the sender is still waiting. `answer_reminder_time` is when that reminder was
-- sent: the job claims a conversation by setting it, so a second run, or two runs at once, cannot send
-- a second one. Null for every conversation that never got one.
--
-- The table has row level security on and no policy, so the anon key reads none of this.
alter table private_user_message_channels
  add column if not exists answer_reminder_time timestamp with time zone;
