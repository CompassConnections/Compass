-- Places online where Compass could be posted, as members name them (common/src/place-suggestions.ts).
--
-- Two sources:
--   * `signup`: the optional "Where did you hear about Compass?" on the name step of /signup, written in the
--     same transaction that creates the account;
--   * `referrals`: the "Know a place where Compass would fit?" form on /referrals, with an optional note.
--
-- The answers are free text and often personal ("my friend Anna told me"), so they go with the account
-- (`on delete cascade`) and are read only by admins, through the API. The browser's Supabase client is
-- anon-only, so anything anon can read is public: enable RLS with no policy, and drop the default table
-- grants too, because TRUNCATE ignores RLS (as for `job_applications`).

create table if not exists place_suggestions (
  id bigint generated always as identity primary key,
  created_time timestamptz not null default now(),
  user_id text not null references users (id) on delete cascade,
  source text not null,
  -- A name or a link, one line, at most 300 characters (checked by the API).
  place text not null,
  -- Only from /referrals: whether promotion is allowed there, whether they would post themselves.
  note text,
  constraint place_suggestions_source_check check (source in ('signup', 'referrals'))
);

-- For the cascade when an account is deleted.
create index if not exists place_suggestions_user_id_idx on place_suggestions (user_id);

alter table place_suggestions enable row level security;

revoke all on table place_suggestions from anon, authenticated;

revoke all on sequence place_suggestions_id_seq from anon, authenticated;
