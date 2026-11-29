-- Spaces (docs/spaces.md): parts of Compass reserved for people who share one identity. The spaces
-- themselves are defined in code (common/src/spaces.ts), so `space` is free text here, like
-- `job_applications.position`: a new space needs no migration.
--
--   space_members                         who is in which space, how they got there, and (Impact) their
--                                         paths and verification.
--   space_proposals                       what members send from the form at the foot of /spaces.
--   profiles.discoverable_outside_spaces  the "who can find me" setting. False means "only my spaces":
--                                         the member is listed to, and can be written to by, only people
--                                         who share a space with them (docs/spaces.md §6).

create table if not exists space_members (
  id bigint generated always as identity primary key,
  user_id text not null references users (id) on delete cascade,
  space text not null,
  -- landing: registered by the onboarding of a space page. moved: placed there by a moderator.
  -- invited: accepted a prompt. self: joined later from settings or /spaces.
  source text not null,
  joined_at timestamptz not null default now(),
  -- Impact: the paths the member picked (work, giving, time, preparing).
  paths text[] not null default '{}',
  -- Impact: the paths a moderator confirmed. A member is verified when this is not empty.
  verified_paths text[] not null default '{}',
  verified_at timestamptz,
  verified_by text references users (id) on delete set null,
  verified_via text,
  verification_note text,
  -- What the member answered to "are you also open to meeting people outside this space?" in the
  -- space onboarding. Kept apart from the live setting on `profiles`, which they can change later:
  -- the share answering "no" is the figure docs/spaces.md §10 asks for.
  onboarding_open_to_all boolean,
  -- Set when a moderator removes the member: the row stays, is no longer a membership, and blocks
  -- joining again until this date. Leaving by choice deletes the row instead.
  removed_until timestamptz,
  constraint space_members_user_space_key unique (user_id, space),
  constraint space_members_source_check check (source in ('landing', 'moved', 'invited', 'self')),
  constraint space_members_verified_via_check check (verified_via in ('request', 'manual'))
);

-- The directory of one space, and the shared-space test of every search.
create index if not exists space_members_space_active_idx on space_members (space, user_id)
  where removed_until is null;

-- Memberships say who a member is (vegan, giving a tenth of their income) and the verification note is
-- a moderator's private remark. The browser's Supabase client is anon-only, so anything anon can read
-- is public: RLS with no policy, and the default grants dropped too, because TRUNCATE ignores RLS.
alter table space_members enable row level security;

revoke all on table space_members from anon, authenticated;

revoke all on sequence space_members_id_seq from anon, authenticated;

create table if not exists space_proposals (
  id bigint generated always as identity primary key,
  created_time timestamptz not null default now(),
  -- Kept when the member leaves: the proposal is still worth reading.
  user_id text references users (id) on delete set null,
  who_for text not null,
  why text not null
);

alter table space_proposals enable row level security;

revoke all on table space_proposals from anon, authenticated;

revoke all on sequence space_proposals_id_seq from anon, authenticated;

alter table public.profiles
    add column if not exists discoverable_outside_spaces boolean not null default true;

comment on column public.profiles.discoverable_outside_spaces is 'Who can find me (docs/spaces.md §3). False = only members of a space this member is in can find or write to them. Only meaningful while the member is in a space.';
