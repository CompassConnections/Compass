-- Reported conversations (docs/reported-conversations.md).
--
-- A member who reports someone from inside a 1:1 conversation can attach it. The thread is copied, as it
-- stands at that moment, in the same transaction as the report, so a message the reported person deletes
-- or edits afterwards is still there for the administrator who reads it. The copy keeps the rows as they
-- are stored (encrypted, never decrypted on the way in); only the admin read endpoint decrypts.
--
-- - `reports` gains its resolution: who resolved it, when, and an optional note. Resolving locks the
--   copy (the read endpoint refuses), and the copy's messages are deleted 30 days later by the daily job.
-- - `report_conversations`: one row per report with a conversation attached (the channel, both
--   participants, the message the reporter pointed at). It outlives its messages, with `purged_time`
--   set, so the list can still say a conversation was attached.
-- - `report_conversation_messages`: the copied rows.
-- - `report_conversation_reads`: every time an administrator opened the copy. Kept with the report.
--
-- Both participants are foreign keys with `on delete cascade`: when either deletes their account, the
-- copy goes with it, as the privacy policy says deletion removes one's messages. The report row itself
-- already survives an account deletion (`user_id` and `content_owner_id` are `on delete set null`).
--
-- Row level security is on with no policy on all three tables, like `contact`: the browser only ever
-- holds the anon key, so anything it could read would be public. The API reads them as the service role.

alter table reports
  add column if not exists resolved_time timestamptz,
  add column if not exists resolved_by text references users (id) on delete set null,
  add column if not exists resolution_note text;

create table if not exists report_conversations (
  report_id text primary key references reports (content_id) on delete cascade,
  -- No foreign key: the copy is what is kept, whatever becomes of the channel.
  channel_id bigint not null,
  reporter_id text not null references users (id) on delete cascade,
  reported_id text not null references users (id) on delete cascade,
  -- The message the reporter chose "Report" on, when they started from one.
  anchor_message_id bigint,
  message_count integer not null default 0,
  created_time timestamptz not null default now(),
  -- Set when the copied messages are deleted, 30 days after the report is resolved.
  purged_time timestamptz
);

create table if not exists report_conversation_messages (
  report_id text not null references report_conversations (report_id) on delete cascade,
  message_id bigint not null,
  user_id text,
  created_time timestamptz not null,
  visibility text not null,
  kind text,
  ciphertext text,
  iv text,
  tag text,
  is_edited boolean not null default false,
  edited_at timestamptz,
  primary key (report_id, message_id)
);

create table if not exists report_conversation_reads (
  id bigint generated always as identity primary key,
  report_id text not null references reports (content_id) on delete cascade,
  -- Set null rather than cascade: the log of a reading should outlive the admin's account.
  admin_id text references users (id) on delete set null,
  read_time timestamptz not null default now()
);

create index if not exists report_conversation_reads_report_id_idx
  on report_conversation_reads (report_id, read_time desc);

create index if not exists report_conversations_reporter_id_idx on report_conversations (reporter_id);
create index if not exists report_conversations_reported_id_idx on report_conversations (reported_id);

alter table report_conversations enable row level security;
alter table report_conversation_messages enable row level security;
alter table report_conversation_reads enable row level security;
