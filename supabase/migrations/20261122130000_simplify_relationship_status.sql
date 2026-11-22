-- Relationship status goes from five options to three: 'single', 'long_term' (now labelled
-- "In a relationship") and 'married'.
--
--   'open'   -> 'long_term'. An open relationship is a relationship; that it is open is already said by
--               `pref_romantic_styles`, which is also what the compatibility score reads for it.
--   'casual' -> removed. It says neither single nor partnered, so it is not turned into either. A status
--               made only of it becomes empty, i.e. "not stated".
--
-- Applied to profiles, to the profile_snapshot copies the search-alert job diffs against (so nobody
-- looks like a new match because their status was relabelled), and to saved searches.

do
$$
declare
    target_schema text;
begin
    -- A relabelling, not an edit by the member: it must not move them up "recently updated".
    alter table public.profiles
        disable trigger trigger_update_last_mod_time;

    foreach target_schema in array array ['public', 'profile_snapshot', 'profile_snapshot_staging']
        loop
            if to_regclass(format('%I.profiles', target_schema)) is null then
                continue;
            end if;

            execute format(
                    $sql$
                    update %1$I.profiles p
                    set relationship_status = coalesce(
                            (select array_agg(s.value order by s.position)
                             from (select case e.value when 'open' then 'long_term' else e.value end as value,
                                          min(e.position)                                           as position
                                   from unnest(p.relationship_status) with ordinality as e(value, position)
                                   where e.value <> 'casual'
                                   group by 1) s),
                            '{}')
                    where p.relationship_status && array ['open', 'casual']
                    $sql$, target_schema);
        end loop;

    alter table public.profiles
        enable trigger trigger_update_last_mod_time;

    -- Saved searches. A filter made only of 'casual' is left as it is rather than emptied: emptying it
    -- would widen the search to every status, left alone it simply matches nobody.
    update bookmarked_searches b
    set search_filters = jsonb_set(b.search_filters, array ['relationship_status'], k.mapped)
    from (select b2.id,
                 (select jsonb_agg(s.value order by s.position)
                  from (select case e.value when 'open' then 'long_term' else e.value end as value,
                               min(e.position)                                           as position
                        from jsonb_array_elements_text(b2.search_filters -> 'relationship_status') with ordinality as e(value, position)
                        where e.value <> 'casual'
                        group by 1) s) as mapped
          from bookmarked_searches b2
          where jsonb_typeof(b2.search_filters -> 'relationship_status') = 'array') k
    where k.id = b.id
      and k.mapped is not null
      and k.mapped is distinct from b.search_filters -> 'relationship_status';
end
$$;
