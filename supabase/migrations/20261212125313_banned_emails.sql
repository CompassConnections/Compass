-- Email addresses of accounts deleted while banned or on hold (docs/automatic-moderation.md,
-- "A banned account that deletes itself").
--
-- Deleting an account removes the `users` row and the Firebase login, so the same address could sign
-- up again with a clean record: a hold placed overnight was escaped by deleting the account before a
-- moderator woke up, and a confirmed ban by deleting and coming back. When such an account is deleted
-- the API keeps a fingerprint of its address here, and a signup with the same address starts under
-- the ban the old account had.
--
-- Never the address itself. `email_hash` is an HMAC-SHA256 of the normalised address under the
-- server's key (`backend/shared/src/moderation/banned-emails.ts`), so it cannot be read back, and
-- cannot be tested against a list of addresses without that key. It names no account: the user row
-- it came from is gone.
--
-- `ban_reason` is the `users.ban_reason` the account had when it was deleted (null for the full
-- lockout of a banned device). A provisional hold expires (`expires_at`): nobody ever judged that
-- account. A confirmed ban does not.
--
-- Read and written by the API only. The browser's Supabase client is anon-only, so RLS is on with no
-- policy and the default grants are dropped, as for `place_suggestions`.

create table if not exists banned_emails (
  email_hash text primary key,
  ban_reason text,
  created_time timestamptz not null default now(),
  expires_at timestamptz,
  constraint banned_emails_ban_reason_check check (
    ban_reason in ('auto_rate_limit', 'under_review', 'confirmed_abuse')
  )
);

alter table banned_emails enable row level security;

revoke all on table banned_emails from anon, authenticated;
