-- The forum category of the Covid-conscious space (docs/covid-conscious-space.md §6, docs/forum.md):
-- one category per space, read and written only by the members of that space. The list is
-- FORUM_CATEGORIES in common/src/forum.ts; the constraint repeats it, so a new category is a migration.

alter table forum_threads drop constraint if exists forum_threads_category_check;

alter table forum_threads
  add constraint forum_threads_category_check check (
    category in (
      'spreading', 'using', 'ideas', 'local', 'vegan', 'impact', 'covid-conscious', 'contributing'
    )
  );
