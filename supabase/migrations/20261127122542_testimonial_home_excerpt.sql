-- A moderator's cut of a testimonial, for the home page.
--
-- The home page ends on a member's words beside the sign-up button. A testimonial says there what a
-- profile excerpt cannot (that Compass is different from the other sites), but the wall publishes
-- testimonials whole and that slot holds about fifty words. `home_excerpt` is the passage shown
-- there: the member's own sentences, with `[…]` where something between them was left out. The API
-- refuses an excerpt that is not made of the body's words, so a cut can shorten a testimonial but
-- never rewrite one. Null, the default, means the testimonial is not on the home page.
--
-- The lengths mirror MIN_/MAX_TESTIMONIAL_EXCERPT_LENGTH in common/src/testimonials/testimonials.ts.
--
-- The table has row level security on and no policies, so this is not readable through PostgREST.
alter table testimonials
  add column if not exists home_excerpt text;

alter table testimonials
  drop constraint if exists testimonials_home_excerpt_check;

alter table testimonials
  add constraint testimonials_home_excerpt_check
    check (home_excerpt is null or (char_length(home_excerpt) >= 40 and char_length(home_excerpt) <= 400));
