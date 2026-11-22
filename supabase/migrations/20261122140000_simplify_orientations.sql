-- Orientation goes from twenty options to seven: straight, gay, lesbian, bisexual, asexual, demisexual,
-- queer. The member's own word for anything more specific lives in the free-text `orientation_details`,
-- which this migration fills in so that nothing anyone said about themselves is lost:
--
--   pansexual, heteroflexible, homoflexible          -> 'bisexual', old label appended to the details
--   gray-asexual, reciprosexual, akiosexual, aceflux -> 'asexual', old label appended to the details
--   questioning, and the romantic orientations (grayromantic, demiromantic, recipromantic,
--   akioromantic, aroflux)                           -> removed, old label appended to the details.
--                                                       Romantic orientation is a different question
--                                                       from this one and has no counterpart here.
--
-- Applied to profiles, to the profile_snapshot copies the search-alert job diffs against (so nobody
-- looks like a new match because their orientation was relabelled), and to saved searches.
--
-- Orientation takes no part in the compatibility score, so nothing needs recomputing.

do
$$
declare
    target_schema text;
begin
    create temp table _orientation_map
    (
        old_value text primary key,
        new_value text, -- null: no counterpart, the value is removed
        label     text not null
    ) on commit drop;

    insert into _orientation_map (old_value, new_value, label)
    values ('pansexual', 'bisexual', 'Pansexual'),
           ('heteroflexible', 'bisexual', 'Heteroflexible'),
           ('homoflexible', 'bisexual', 'Homoflexible'),
           ('gray-asexual', 'asexual', 'Gray-asexual'),
           ('reciprosexual', 'asexual', 'Reciprosexual'),
           ('akiosexual', 'asexual', 'Akiosexual'),
           ('aceflux', 'asexual', 'Aceflux'),
           ('questioning', null, 'Questioning'),
           ('grayromantic', null, 'Grayromantic'),
           ('demiromantic', null, 'Demiromantic'),
           ('recipromantic', null, 'Recipromantic'),
           ('akioromantic', null, 'Akioromantic'),
           ('aroflux', null, 'Aroflux');

    -- A relabelling, not an edit by the member: it must not move them up "recently updated".
    alter table public.profiles
        disable trigger trigger_update_last_mod_time;

    foreach target_schema in array array ['public', 'profile_snapshot', 'profile_snapshot_staging']
        loop
            if to_regclass(format('%I.profiles', target_schema)) is null then
                continue;
            end if;

            -- One statement, so the labels are read from the array before it is rewritten. They go after
            -- whatever the member already wrote, in the order they had picked them, skipping any word
            -- they had already written themselves.
            execute format(
                    $sql$
                    update %1$I.profiles p
                    set orientation_details = concat_ws(
                            ', ',
                            nullif(btrim(p.orientation_details), ''),
                            (select string_agg(m.label, ', ' order by e.position)
                             from unnest(p.orientation) with ordinality as e(value, position)
                                      join _orientation_map m on m.old_value = e.value
                             where position(lower(m.label) in lower(coalesce(p.orientation_details, ''))) = 0)),
                        orientation         = coalesce(
                                (select array_agg(s.value order by s.position)
                                 from (select coalesce(m.new_value, case when m.old_value is null then e.value end) as value,
                                              min(e.position)                                                        as position
                                       from unnest(p.orientation) with ordinality as e(value, position)
                                                left join _orientation_map m on m.old_value = e.value
                                       group by 1) s
                                 where s.value is not null),
                                '{}')
                    where p.orientation && array(select old_value from _orientation_map)
                    $sql$, target_schema);
        end loop;

    alter table public.profiles
        enable trigger trigger_update_last_mod_time;

    -- Saved searches. A filter made only of removed values is left as it is rather than emptied:
    -- emptying it would widen the search to every orientation, left alone it simply matches nobody.
    update bookmarked_searches b
    set search_filters = jsonb_set(b.search_filters, array ['orientation'], k.mapped)
    from (select b2.id,
                 (select jsonb_agg(s.value order by s.position)
                  from (select coalesce(m.new_value, case when m.old_value is null then e.value end) as value,
                               min(e.position)                                                        as position
                        from jsonb_array_elements_text(b2.search_filters -> 'orientation') with ordinality as e(value, position)
                                 left join _orientation_map m on m.old_value = e.value
                        group by 1) s
                  where s.value is not null) as mapped
          from bookmarked_searches b2
          where jsonb_typeof(b2.search_filters -> 'orientation') = 'array') k
    where k.id = b.id
      and k.mapped is not null
      and k.mapped is distinct from b.search_filters -> 'orientation';
end
$$;
