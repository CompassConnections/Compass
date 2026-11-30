-- Raise the ceiling on a testimonial's home page excerpt from 400 to 600 characters: 400 cut
-- testimonials short of a sentence worth keeping. The slot holds about seventy words at its type size.
--
-- The lengths mirror MIN_/MAX_TESTIMONIAL_EXCERPT_LENGTH in common/src/testimonials/testimonials.ts.
alter table testimonials
    drop constraint if exists testimonials_home_excerpt_check;

alter table testimonials
    add constraint testimonials_home_excerpt_check
        check (home_excerpt is null or (char_length(home_excerpt) >= 40 and char_length(home_excerpt) <= 600));
