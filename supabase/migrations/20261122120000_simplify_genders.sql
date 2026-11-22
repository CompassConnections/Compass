-- Gender goes from twenty flat options to five: woman ('female'), man ('male'), 'non-binary', and the
-- trans pair 'trans-woman' / 'trans-man', which the app shows as a "trans" checkbox next to the first
-- three and keeps behind "Show trans genders" in searches.
--
-- The old list mixed identities with non-binary subtypes and things that are not a gender at all, and
-- only the literal 'non-binary' was ever understood by matching and filters. The member's own word now
-- lives in the free-text `gender_details`, which this migration fills in so that nothing anyone said
-- about themselves is lost:
--
--   trans woman / trans man -> unchanged
--   non-binary subtypes     -> 'non-binary', old label appended to gender_details
--   'other'                 -> 'non-binary', nothing appended ("Other gender" says nothing)
--   transgender, transsexual, intersex
--                           -> null, old label appended to gender_details. These do not say which of
--                              the five applies, so the member picks again on their next edit.
--
-- Everywhere a gender value is stored gets the same treatment:
--
--   * profiles.gender / gender_details / pref_gender
--   * the profile_snapshot (and in-flight profile_snapshot_staging) copies of profiles. The search-alert
--     job diffs `public` against them, so leaving them on the old values would make every member whose
--     gender was rewritten look like a brand-new match and email it to whoever saved a matching search.
--   * bookmarked_searches.search_filters ('genders' and 'pref_gender')
--
-- `compatibility_scores` is derived from these columns and is rebuilt from the admin page afterwards
-- ("recompute all" on /admin/compatibility-questions): which pairs are gender-compatible changes here.
--
-- One `do` block so the mapping table, the trigger switch and every update share a session and a
-- transaction.

do
$$
declare
    target_schema text;
    filter_key    text;
begin
    create temp table _gender_map
    (
        old_value text primary key,
        new_value text, -- null: cannot be mapped, the member picks again
        label     text  -- appended to gender_details when a profile's own gender is rewritten
    ) on commit drop;

    insert into _gender_map (old_value, new_value, label)
    values ('agender', 'non-binary', 'Agender'),
           ('androgynous', 'non-binary', 'Androgynous'),
           ('bigender', 'non-binary', 'Bigender'),
           ('genderfluid', 'non-binary', 'Genderfluid'),
           ('genderqueer', 'non-binary', 'Genderqueer'),
           ('gender-nonconforming', 'non-binary', 'Gender nonconforming'),
           ('hijra', 'non-binary', 'Hijra'),
           ('pangender', 'non-binary', 'Pangender'),
           ('transfeminine', 'non-binary', 'Transfeminine'),
           ('transmasculine', 'non-binary', 'Transmasculine'),
           ('two-spirit', 'non-binary', 'Two-Spirit'),
           ('other', 'non-binary', null),
           ('transgender', null, 'Transgender'),
           ('transsexual', null, 'Transsexual'),
           ('intersex', null, 'Intersex');

    -- This is a relabelling, not an edit by the member: it must not move them up "recently updated".
    alter table public.profiles
        disable trigger trigger_update_last_mod_time;

    foreach target_schema in array array ['public', 'profile_snapshot', 'profile_snapshot_staging']
        loop
            if to_regclass(format('%I.profiles', target_schema)) is null then
                continue;
            end if;

            -- Who they would like to meet. Mapped values collapse onto the five (deduplicated, original
            -- order kept), unmappable ones are dropped, and anything unknown is left alone. A preference
            -- made only of unmappable values becomes empty, i.e. "not stated".
            execute format(
                    $sql$
                    update %1$I.profiles p
                    set pref_gender = coalesce(
                            (select array_agg(s.value order by s.position)
                             from (select coalesce(m.new_value, case when m.old_value is null then e.value end) as value,
                                          min(e.position)                                                        as position
                                   from unnest(p.pref_gender) with ordinality as e(value, position)
                                            left join _gender_map m on m.old_value = e.value
                                   group by 1) s
                             where s.value is not null),
                            '{}')
                    where p.pref_gender && array(select old_value from _gender_map)
                    $sql$, target_schema);

            -- Their own gender. The label is appended after whatever they already wrote, unless they
            -- already wrote it themselves.
            execute format(
                    $sql$
                    update %1$I.profiles p
                    set gender         = m.new_value,
                        gender_details = case
                                             when m.label is null
                                                 or position(lower(m.label) in lower(coalesce(p.gender_details, ''))) > 0
                                                 then p.gender_details
                                             else concat_ws(', ', nullif(btrim(p.gender_details), ''), m.label)
                            end
                    from _gender_map m
                    where p.gender = m.old_value
                    $sql$, target_schema);
        end loop;

    alter table public.profiles
        enable trigger trigger_update_last_mod_time;

    -- Saved searches. Same mapping as pref_gender, with one difference: a filter made only of unmappable
    -- values is left as it is rather than emptied. Emptying it would widen the search to every gender and
    -- start alerting its owner about everyone; left alone it simply matches nobody.
    -- One key per pass: an `update ... from` that matched a row twice would apply only one of the two.
    foreach filter_key in array array ['genders', 'pref_gender']
        loop
            update bookmarked_searches b
            set search_filters = jsonb_set(b.search_filters, array [filter_key], k.mapped)
            from (select b2.id,
                         (select jsonb_agg(s.value order by s.position)
                          from (select coalesce(m.new_value, case when m.old_value is null then e.value end) as value,
                                       min(e.position)                                                        as position
                                from jsonb_array_elements_text(b2.search_filters -> filter_key) with ordinality as e(value, position)
                                         left join _gender_map m on m.old_value = e.value
                                group by 1) s
                          where s.value is not null) as mapped
                  from bookmarked_searches b2
                  where jsonb_typeof(b2.search_filters -> filter_key) = 'array') k
            where k.id = b.id
              and k.mapped is not null
              and k.mapped is distinct from b.search_filters -> filter_key;
        end loop;
end
$$;
