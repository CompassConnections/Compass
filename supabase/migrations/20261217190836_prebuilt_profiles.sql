-- Draft profiles built from a public date-me doc before its author has an account
-- (docs/prebuilt-profiles.md). The author is sent a private link to the draft, and claims it by
-- signing up with it, deletes it, or leaves it: it is deleted 30 days after it was built.
--
-- A table of its own and not a `profiles` row: nobody has agreed to be a member yet, so nothing that
-- lists, counts, searches, scores or emails members may come across one.
--
-- `profile` is what the profile import extracts (`llm-extract-profile`), with interests, causes and
-- work as names, not ids, so that an option merged away in the meantime still resolves.
-- `matches` is which members the email named, kept as the record of it.
-- `token_hash` is the SHA-256 of the token in the link: reading this table does not open a draft.
create table if not exists prebuilt_profiles (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  -- Where the author was written to: an email address, or `signal:handle`, `instagram:handle`…
  contact text not null,
  first_name text not null,
  source_url text not null,
  profile jsonb not null,
  matches jsonb not null default '[]'::jsonb,
  -- The login that opened the draft in the sign-up form. Not a foreign key: the `users` row only
  -- exists once the sign-up is finished, which is what tells the daily job that the draft is done.
  claimed_by text,
  created_time timestamptz not null default now(),
  expires_at timestamptz not null
);

create index if not exists prebuilt_profiles_expires_at_idx on prebuilt_profiles (expires_at);

-- Everyone a draft was ever built for, as a fingerprint of the contact (HMAC-SHA256 under the
-- server's key, `keyedFingerprint`), so that nobody is written to twice. It outlives the draft.
-- `opted_out` is set when the person deleted the draft themselves: no script may override that.
create table if not exists prebuilt_profile_contacts (
  contact_hash text primary key,
  opted_out boolean not null default false,
  created_time timestamptz not null default now()
);

-- Read and written by the API and the scripts only.
alter table prebuilt_profiles enable row level security;
alter table prebuilt_profile_contacts enable row level security;

revoke all on table prebuilt_profiles from anon, authenticated;
revoke all on table prebuilt_profile_contacts from anon, authenticated;
