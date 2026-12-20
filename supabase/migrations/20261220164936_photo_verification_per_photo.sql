-- Photo verification, per photo (docs/photo-verification.md). The first migration marked the main
-- photo alone, so making another of one's own photos the main one meant a new selfie. Verification
-- is now kept for each photo:
--
--   profiles.verified_photo_urls       the photos of this profile that were matched: the main one
--                                      with a live selfie, the others with a photo already verified.
--                                      Written by the API only.
--   profiles.main_photo_verified_at    no longer written directly: the trigger below derives it. It
--                                      is set while the main photo (`pinned_url`) is one of the
--                                      verified photos, and null otherwise, so reordering verified
--                                      photos keeps it and a new unverified main photo clears it.
--   photo_verifications.photo_results  what each photo of the attempt answered, by URL: 'match',
--                                      'no_match', 'no_face' or 'error'.
--
-- A URL stays in `verified_photo_urls` after its photo leaves the profile: it names a file, and
-- putting the same file back is no reason to check it again.

alter table profiles
  add column if not exists verified_photo_urls text[] not null default '{}';

comment on column profiles.verified_photo_urls is 'The photos of this profile matched by the photo verification (docs/photo-verification.md): the main photo with a live selfie, the others with a photo already verified. Written by the API only.';

comment on column profiles.main_photo_verified_at is 'Derived by a trigger: set while pinned_url is one of verified_photo_urls, null otherwise (docs/photo-verification.md). It is what the "Main photo verified" mark, the filter and the first-message switch read.';

alter table photo_verifications
  add column if not exists photo_results jsonb not null default '{}';

drop trigger if exists profiles_clear_main_photo_verification on profiles;

drop function if exists clear_main_photo_verification();

create or replace function sync_main_photo_verification() returns trigger
language plpgsql
as $$
begin
  if new.pinned_url is not null and new.pinned_url = any (new.verified_photo_urls) then
    -- Keeps the time of the first verification through a reorder.
    new.main_photo_verified_at := coalesce(old.main_photo_verified_at, now());
  else
    new.main_photo_verified_at := null;
  end if;
  return new;
end;
$$;

create trigger profiles_sync_main_photo_verification
  before update of pinned_url, verified_photo_urls, main_photo_verified_at on profiles
  for each row
  execute function sync_main_photo_verification();
