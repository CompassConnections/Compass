-- Pronouns: how a member asks to be addressed, in their own words ("she/her", "they/them", "any").
--
-- Free text, optional, and short: it is shown in the line under the name on the profile, next to the
-- gender, so it is held to 30 characters (MAX_PRONOUNS_LENGTH in common/src/gender.ts). It is a field
-- of its own in common/src/profiles/visibility.ts, with its own audience: a member may hide their
-- gender and still say how to address them. No index: nothing filters, searches or matches on it.

alter table public.profiles
    add column if not exists pronouns text;

alter table public.profiles
    drop constraint if exists profiles_pronouns_length_check;

alter table public.profiles
    add constraint profiles_pronouns_length_check check (char_length(pronouns) <= 30);
