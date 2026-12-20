-- Photo verification (docs/photo-verification.md): a member proves with a live selfie, checked by a
-- provider, that the main photo of their profile is of them.
--
--   profiles.main_photo_verified_at       when the main photo (`pinned_url`) was matched with a live
--                                         selfie. Null: not verified. It is the one fact the "Main
--                                         photo verified" mark states, and it says nothing about the
--                                         rest of the profile. Written by the API only.
--   profiles.verified_photo_senders_only  the member's own choice: only members whose main photo is
--                                         verified can start a conversation with them. It applies
--                                         only while their own main photo is verified.
--   photo_verifications                   one row per attempt: who, the provider's session, the photo
--                                         that was compared, and the outcome. Never the selfie.
--
-- The mark is about one photo, so it goes when that photo does: the trigger below clears
-- `main_photo_verified_at` whenever `pinned_url` changes, whatever wrote the change.

alter table profiles
  add column if not exists main_photo_verified_at timestamptz,
  add column if not exists verified_photo_senders_only boolean not null default false;

comment on column profiles.main_photo_verified_at is 'When the main photo (pinned_url) was matched with a live selfie by the provider (docs/photo-verification.md). Null when not verified. Cleared by a trigger when pinned_url changes.';

comment on column profiles.verified_photo_senders_only is 'Only members whose main photo is verified can start a conversation with this member (docs/photo-verification.md). Applies only while this member''s own main photo is verified.';

create or replace function clear_main_photo_verification() returns trigger
language plpgsql
as $$
begin
  if new.pinned_url is distinct from old.pinned_url then
    new.main_photo_verified_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_clear_main_photo_verification on profiles;

create trigger profiles_clear_main_photo_verification
  before update of pinned_url on profiles
  for each row
  execute function clear_main_photo_verification();

-- One row per attempt. `photo_url` is the main photo the selfie was compared with, so a result that
-- arrives after the member changed their main photo is not applied to the new one. `required_by` is
-- the moderator who asked for it, when one did. Read and written by the API only: the browser's
-- Supabase client is anon-only, so RLS is on with no policy and the default grants are dropped.
create table if not exists photo_verifications (
  id bigint generated always as identity primary key,
  user_id text not null references users (id) on delete cascade,
  provider text not null,
  provider_session_id text,
  status text not null default 'pending',
  photo_url text not null,
  failure_reason text,
  required_by text references users (id) on delete set null,
  created_time timestamptz not null default now(),
  decided_time timestamptz,
  constraint photo_verifications_status_check check (
    status in ('pending', 'passed', 'failed', 'expired')
  )
);

create index if not exists photo_verifications_user_id_idx on photo_verifications (user_id, created_time desc);

create unique index if not exists photo_verifications_session_idx on photo_verifications (provider, provider_session_id)
where
  provider_session_id is not null;

alter table photo_verifications enable row level security;

revoke all on table photo_verifications from anon, authenticated;
