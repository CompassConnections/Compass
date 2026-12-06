-- The space whose home page a testimonial's excerpt stands on.
--
-- The main home page ends on a testimonial, where a moderator has cut an excerpt for it
-- (`home_excerpt`). A space's page (`/vegan`, `/impact`) ended on a passage of a member's profile
-- whatever testimonials there were, so that the person quoted is one of the space: nothing said
-- which testimonial a member of the space had written. `home_space` says it. A moderator sets it,
-- and the space's page then shows that testimonial's excerpt beside its last sign-up button, in the
-- place of the profile passage.
--
-- It adds a page and takes none away: a testimonial with a space still stands on the main home page
-- when it is the first with an excerpt in the wall's order. Null, the default, is a testimonial for
-- the main page only. Without a `home_excerpt` the column decides nothing.
--
-- Free text, like `space_members.space`: the spaces are defined in code (common/src/spaces.ts), so a
-- new one needs no migration. The API accepts only their slugs.
--
-- The table has row level security on and no policies, so this is not readable through PostgREST.
alter table testimonials
  add column if not exists home_space text;
