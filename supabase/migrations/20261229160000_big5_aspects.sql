-- The two aspects of each Big Five trait (Big Five Aspect Scales), next to the five trait scores.
--
--   big5_aspect_intellect, big5_aspect_openness               under big5_openness
--   big5_aspect_industriousness, big5_aspect_orderliness      under big5_conscientiousness
--   big5_aspect_enthusiasm, big5_aspect_assertiveness         under big5_extraversion
--   big5_aspect_compassion, big5_aspect_politeness            under big5_agreeableness
--   big5_aspect_withdrawal, big5_aspect_volatility            under big5_neuroticism
--
-- 0 to 100 like the traits, null when not answered. They belong to the `big5` field of
-- common/src/profiles/visibility.ts and share its audience. No index: nothing filters or sorts on
-- them, they are only shown on the profile.

alter table public.profiles
    add column if not exists big5_aspect_intellect smallint,
    add column if not exists big5_aspect_openness smallint,
    add column if not exists big5_aspect_industriousness smallint,
    add column if not exists big5_aspect_orderliness smallint,
    add column if not exists big5_aspect_enthusiasm smallint,
    add column if not exists big5_aspect_assertiveness smallint,
    add column if not exists big5_aspect_compassion smallint,
    add column if not exists big5_aspect_politeness smallint,
    add column if not exists big5_aspect_withdrawal smallint,
    add column if not exists big5_aspect_volatility smallint;

alter table public.profiles
    drop constraint if exists big5_aspects_range_check;

alter table public.profiles
    add constraint big5_aspects_range_check check (
        big5_aspect_intellect between 0 and 100
            and big5_aspect_openness between 0 and 100
            and big5_aspect_industriousness between 0 and 100
            and big5_aspect_orderliness between 0 and 100
            and big5_aspect_enthusiasm between 0 and 100
            and big5_aspect_assertiveness between 0 and 100
            and big5_aspect_compassion between 0 and 100
            and big5_aspect_politeness between 0 and 100
            and big5_aspect_withdrawal between 0 and 100
            and big5_aspect_volatility between 0 and 100
        );
