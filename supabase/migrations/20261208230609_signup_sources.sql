-- Where a new member came from, read without asking (common/src/signup-source.ts): the `utm_*` tags of
-- the link they followed and the host of the page that link was on. The browser reads them on the page
-- the visitor lands on and sends them with the sign-up, which writes the row in the transaction that
-- creates the account. A member with none of the four (a typed address) has no row.
--
-- One row per member, so the member is the key. It says how someone found Compass, which is about them,
-- so it goes with the account (`on delete cascade`) and is read only by admins: in SQL, and through the
-- API for one member ("Private info" on their profile). The browser's Supabase client is anon-only, so
-- anything anon can read is public: enable RLS with no policy, and drop the default table grants too,
-- because TRUNCATE ignores RLS (as for `place_suggestions`).

create table if not exists signup_sources (
  user_id text primary key references users (id) on delete cascade,
  created_time timestamptz not null default now(),
  -- Lowercase, at most 100 characters each (checked by the API).
  utm_source text,
  utm_medium text,
  utm_campaign text,
  -- The host only, without `www.`, never the path.
  referring_host text
);

alter table signup_sources enable row level security;

revoke all on table signup_sources from anon, authenticated;
