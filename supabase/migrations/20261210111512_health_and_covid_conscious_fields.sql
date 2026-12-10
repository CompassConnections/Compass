-- Three ticks of the profile form, and the answers under the third (docs/covid-conscious-space.md).
--
--   has_disability          the member says they are disabled
--   has_chronic_illness   the member says they are chronically ill
--   covid_conscious      the member takes precautions against COVID and other airborne illness; it is
--                        also the entry rule of the Covid-conscious space, as `vegan` in `diet` is the
--                        Vegan space's
--   covid_precautions    several of: respirator_indoors, mask_crowded, no_indoor_dining, clean_air
--   covid_details        "Why I'm covid-conscious", free text
--   covid_partner_needs  "What I need in a partner", free text
--
-- A tick is set when the column is true. False and null both mean "not ticked": the form has no "no"
-- to give, so unticked and never answered are one state. Each tick is a field of its own in
-- common/src/profiles/visibility.ts; the three `covid_*` answers belong to the `covid_conscious` field
-- and share its audience.
--
-- The two free texts join the search text under that audience, and only while the tick is set (the
-- columns are kept when it is unticked, and not read). So the function and its trigger are redefined
-- with them, from their last definition in 20261126121000_space_profile_fields.sql.

alter table public.profiles
    add column if not exists has_disability boolean,
    add column if not exists has_chronic_illness boolean,
    add column if not exists covid_conscious boolean,
    add column if not exists covid_precautions text[],
    add column if not exists covid_details text,
    add column if not exists covid_partner_needs text;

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
    diet_details_part      text;
    impact_details_part    text;
    covid_part             text;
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
           religious_beliefs,
           diet_details,
           impact_details,
           case when covid_conscious then concat_ws(' ', covid_details, covid_partner_needs) end
    into
        headline_part, occupation_title_part, company_part,
        university_part, city_part, country_part, born_in_location_part,
        raised_in_city_part, raised_in_country_part, political_details_part, religious_beliefs_part,
        diet_details_part, impact_details_part, covid_part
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
                                when coalesce(fv ->> 'diet', 'member') in ('public', 'member')
                                    then diet_details_part end,
                            case
                                when coalesce(fv ->> 'impact', 'member') in ('public', 'member')
                                    then impact_details_part end,
                            case
                                when coalesce(fv ->> 'covid_conscious', 'member') in ('public', 'member')
                                    then covid_part end,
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

create or replace trigger trg_profiles_rebuild_search
    after insert or update of headline, occupation_title, company, university, city, country,
        born_in_location, raised_in_city, raised_in_country, political_details, religious_beliefs, bio,
        keywords, field_visibility, diet_details, impact_details, covid_conscious, covid_details,
        covid_partner_needs
    on public.profiles
    for each row
execute function trg_profiles_rebuild_search();
