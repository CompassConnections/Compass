-- "Open to COVID precautions", a fourth tick of the "Health and accessibility" section
-- (docs/covid-conscious-space.md §4.1).
--
--   covid_open   the member would take precautions, or more of them, for a partner or a close friend
--
-- It is for the member who takes none today and would for someone, and for the covid-conscious
-- member who would take more. It does not open the Covid-conscious space, whose rule stays
-- `covid_conscious` alone (Martin, 2026-12-12): the members of that space can add the people who
-- ticked this to their search of its directory. Set when true; false and null both mean not
-- ticked, as for the three other ticks. It is a field of its own in
-- common/src/profiles/visibility.ts, with its own audience.

alter table public.profiles
    add column if not exists covid_open boolean;
