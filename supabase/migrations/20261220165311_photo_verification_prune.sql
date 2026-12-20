-- Photo verification: `verified_photo_urls` only ever names photos that are on the profile
-- (docs/photo-verification.md).
--
-- The list is read with the photos, by everyone who sees them, so it must not keep the address of
-- a photo its owner took off their profile. The trigger now drops such an address when the photos
-- change, before deriving `main_photo_verified_at` as it did. A photo that is put back is simply
-- compared again, which costs the member nothing.

comment on column profiles.verified_photo_urls is 'The photos of this profile matched by the photo verification (docs/photo-verification.md): the main photo with a live selfie, the others with a photo already verified. Only ever photos that are on the profile: a trigger drops the others. Written by the API only.';

create or replace function sync_main_photo_verification() returns trigger
language plpgsql
as $$
begin
  new.verified_photo_urls := coalesce(
    array(
      select distinct url
      from unnest(new.verified_photo_urls) as url
      where url = new.pinned_url or url = any (coalesce(new.photo_urls, '{}'))
    ),
    '{}'
  );
  if new.pinned_url is not null and new.pinned_url = any (new.verified_photo_urls) then
    -- Keeps the time of the first verification through a reorder.
    new.main_photo_verified_at := coalesce(old.main_photo_verified_at, now());
  else
    new.main_photo_verified_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_sync_main_photo_verification on profiles;

create trigger profiles_sync_main_photo_verification
  before update of pinned_url, photo_urls, verified_photo_urls, main_photo_verified_at on profiles
  for each row
  execute function sync_main_photo_verification();
