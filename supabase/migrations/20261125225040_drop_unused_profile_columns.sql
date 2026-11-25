-- Drop three profile columns nothing writes any more:
--
--   occupation                 the job title moved to `occupation_title` (the form's "Job title" field);
--                              `occupation` is left over from before and only read as a fallback.
--   religious_belief_strength  never collected by the profile form, never scored or shown.
--   raised_in_radius           never set by the form. The search filter of the same name is a query
--                              parameter matched against raised_in_lat / raised_in_lon, not this column.
--
-- A leftover `occupation` is copied into an empty `occupation_title` first, so no job title is lost.
-- The search-text function and its trigger read `occupation`, so both are redefined without it; the
-- profile_snapshot copies lose the columns too (they are rebuilt from public on every search-alert run).

-- 1. Keep any job title that only lives in the old column ---------------------------------------------------

-- A move between columns, not an edit by the member: it must not move them up "recently updated".
alter table public.profiles
    disable trigger trigger_update_last_mod_time;

update public.profiles
set occupation_title = occupation
where nullif(trim(occupation), '') is not null
  and nullif(trim(occupation_title), '') is null;

alter table public.profiles
    enable trigger trigger_update_last_mod_time;

-- 2. Search text without `occupation` --------------------------------------------------------------------------

-- The trigger lists `occupation` in its `update of` columns, which blocks the drop below.
drop trigger if exists trg_profiles_rebuild_search on public.profiles;

create or replace function rebuild_profile_search(profile_id_param bigint) returns void
    language plpgsql
as
$_$
declare
    fv                     jsonb;
    bio_part               text;
    interests_part         text;
    causes_part            text;
    work_part              text;
    headline_part          text;
    occupation_title_part  text;
    company_part           text;
    university_part        text;
    city_part              text;
    country_part           text;
    born_in_location_part  text;
    raised_in_city_part    text;
    raised_in_country_part text;
    political_details_part text;
    religious_beliefs_part text;
    keywords_part          text;
    searchable             text;
begin
    select coalesce(field_visibility, '{}'::jsonb) into fv from profiles where id = profile_id_param;

    -- Bio text
    select string_agg(distinct trim(both '"' from value::text), ' ')
    into bio_part
    from profiles p,
         jsonb_path_query(p.bio, '$.**.text') as t(value)
    where p.id = profile_id_param;

    -- Interests text
    select string_agg(i.name, ' ')
    into interests_part
    from profile_interests pi
             join interests i on i.id = pi.option_id
    where pi.profile_id = profile_id_param;

    -- Causes text
    select string_agg(i.name, ' ')
    into causes_part
    from profile_causes pc
             join causes i on i.id = pc.option_id
    where pc.profile_id = profile_id_param;

    -- Work text
    select string_agg(i.name, ' ')
    into work_part
    from profile_work pw
             join work i on i.id = pw.option_id
    where pw.profile_id = profile_id_param;

    -- Direct text fields from profiles table
    select headline,
           occupation_title,
           company,
           university,
           city,
           country,
           born_in_location,
           raised_in_city,
           raised_in_country,
           political_details,
           religious_beliefs
    into
        headline_part, occupation_title_part, company_part,
        university_part, city_part, country_part, born_in_location_part,
        raised_in_city_part, raised_in_country_part, political_details_part, religious_beliefs_part
    from profiles
    where id = profile_id_param;

    -- Keywords array
    select string_agg(keyword, ' ')
    into keywords_part
    from profiles p,
         unnest(p.keywords) as keyword
    where p.id = profile_id_param;

    -- A field kept from ordinary members contributes nothing to what they can search.
    searchable := concat_ws(' ',
                            case when coalesce(fv ->> 'bio', 'member') in ('public', 'member') then bio_part end,
                            case
                                when coalesce(fv ->> 'interests', 'member') in ('public', 'member')
                                    then interests_part end,
                            case when coalesce(fv ->> 'causes', 'member') in ('public', 'member') then causes_part end,
                            case when coalesce(fv ->> 'work', 'member') in ('public', 'member') then work_part end,
                            case
                                when coalesce(fv ->> 'headline', 'member') in ('public', 'member')
                                    then headline_part end,
                            case
                                when coalesce(fv ->> 'occupation', 'member') in ('public', 'member')
                                    then occupation_title_part end,
                            case
                                when coalesce(fv ->> 'company', 'member') in ('public', 'member') then company_part end,
                            case
                                when coalesce(fv ->> 'university', 'member') in ('public', 'member')
                                    then university_part end,
                            case
                                when coalesce(fv ->> 'location', 'member') in ('public', 'member')
                                    then concat_ws(' ', city_part, country_part) end,
                            case
                                when coalesce(fv ->> 'raised_in', 'member') in ('public', 'member')
                                    then concat_ws(' ', born_in_location_part, raised_in_city_part,
                                                   raised_in_country_part) end,
                            case
                                when coalesce(fv ->> 'political_beliefs', 'member') in ('public', 'member')
                                    then political_details_part end,
                            case
                                when coalesce(fv ->> 'religion', 'member') in ('public', 'member')
                                    then religious_beliefs_part end,
                            case
                                when coalesce(fv ->> 'keywords', 'member') in ('public', 'member')
                                    then keywords_part end);

    update profiles
    set bio_text    = bio_part,
        search_text = searchable,
        search_tsv  = to_tsvector('english', searchable)
    where id = profile_id_param;
end;
$_$;

-- 3. The columns ---------------------------------------------------------------------------------------------

alter table public.profiles
    drop column if exists occupation,
    drop column if exists religious_belief_strength,
    drop column if exists raised_in_radius;

do
$$
declare
    target_schema text;
begin
    foreach target_schema in array array ['profile_snapshot', 'profile_snapshot_staging']
        loop
            if to_regclass(format('%I.profiles', target_schema)) is null then
                continue;
            end if;
            execute format('alter table %I.profiles drop column if exists occupation, '
                               || 'drop column if exists religious_belief_strength, '
                               || 'drop column if exists raised_in_radius', target_schema);
        end loop;
end;
$$;

-- 4. The trigger again, same columns minus `occupation` --------------------------------------------------------

create or replace trigger trg_profiles_rebuild_search
    after insert or update of headline, occupation_title, company, university, city, country,
        born_in_location, raised_in_city, raised_in_country, political_details, religious_beliefs, bio,
        keywords, field_visibility
    on public.profiles
    for each row
execute function trg_profiles_rebuild_search();
