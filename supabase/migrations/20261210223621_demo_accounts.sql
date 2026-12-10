-- Demo accounts (docs/demo-account.md).
--
-- The account whose password is given to the App Store and Google Play reviewers was kept out of
-- members' way by pausing its profile (`profiles.disabled`). Pausing is the member's own switch, so a
-- reviewer who resumed the profile put it back in the grid and the feed, where members wrote to it.
-- `users.is_demo` is a property of the account that nothing in the app can change: a demo account is
-- left out wherever a paused profile is, whatever its pause switch says, while it uses Compass like
-- any member. Set by hand, on the row.

alter table users
    add column if not exists is_demo boolean not null default false;

comment on column users.is_demo is
    'A demo account (store review): hidden from members like a paused profile, whatever profiles.disabled says. Set by hand. docs/demo-account.md';

-- The two functions the anon key reaches, as 20261115120000_profile_field_visibility.sql left them,
-- with the demo account added to what they close on.

create or replace function get_profile_by_user_id(uid text) returns setof profiles
    language plpgsql
    stable security definer
    set search_path to 'public'
as
$$
declare
    full_row     profiles;
    redacted_row profiles;
    banned       boolean;
    demo         boolean;
begin
    select * into full_row from profiles where user_id = uid limit 1;
    if not found then
        return;
    end if;

    select is_banned_from_posting, is_demo into banned, demo from users where id = uid;

    if full_row.visibility <> 'member'
        and not full_row.disabled
        and not coalesce(banned, false)
        and not coalesce(demo, false)
        and full_row.field_visibility = '{}'::jsonb then
        -- The search vectors are built from the whole profile and are nobody's to read.
        full_row.search_text := null;
        full_row.search_tsv := null;
        return next full_row;
        return;
    end if;

    -- Fields are copied across one by one rather than nulled out of a copy, so a column added to
    -- `profiles` later is excluded by default instead of leaking until someone remembers this file.
    redacted_row.user_id := full_row.user_id;
    redacted_row.visibility := full_row.visibility;
    -- A demo account reads as a paused profile to everyone else, which is what it is to them.
    redacted_row.disabled := full_row.disabled or coalesce(demo, false);
    return next redacted_row;
end;
$$;

create or replace function profile_field_is_public(pid bigint, field text) returns boolean
    language sql
    stable security definer
    set search_path to 'public'
as
$$
select exists (select 1
               from profiles p
                        join users u on u.id = p.user_id
               where p.id = pid
                 and not p.disabled
                 and not coalesce(u.is_banned_from_posting, false)
                 and not u.is_demo
                 -- The field's own choice when it has one, the profile-wide default otherwise: a
                 -- members-only profile may still have a public field, and a public one a hidden field.
                 and coalesce(p.field_visibility ->> field, p.visibility::text) = 'public');
$$;
