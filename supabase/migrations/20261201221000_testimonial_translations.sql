-- A testimonial's words in another language than the one it was written in.
--
-- The home page and the wall show a member's testimonial as written, which is English for nearly
-- all of them, so a reader in French or German met a block of English on a page otherwise in their
-- language. A row here holds one translation of one testimonial: its `body`, its `headline` where it
-- has one, and `home_excerpt`, the translation of the passage a moderator cut for the home page.
-- The pages show the reader's language where a row exists and the original otherwise, and say that
-- it is a translation, with the original one click away (the wall says "published unedited").
--
-- `home_excerpt` is a cut of this row's `body`, as `testimonials.home_excerpt` is of the original:
-- the same sentences, with `[…]` where something between them was left out. Null where the original
-- has no excerpt. Whether a testimonial is on the home page at all stays with the original's
-- excerpt; a translation only says what it reads there.
--
-- A translation runs longer than its English, so each ceiling is above the original's
-- (MAX_TESTIMONIAL_TRANSLATION_* in common/src/testimonials/testimonials.ts mirror these).
--
-- Row level security is on with no policies, as on `testimonials`: a translation of a testimonial
-- still waiting for review must not be readable through PostgREST. The API serves the translations
-- of approved ones (`get-testimonials`).
create table if not exists testimonial_translations (
  testimonial_id bigint not null references testimonials (id) on delete cascade,
  locale text not null,
  body text not null,
  headline text,
  home_excerpt text,
  created_time timestamptz not null default now(),
  updated_time timestamptz not null default now(),
  primary key (testimonial_id, locale),
  constraint testimonial_translations_locale_check check (locale ~ '^[a-z]{2}$'),
  constraint testimonial_translations_body_check
    check (char_length(body) >= 40 and char_length(body) <= 2500),
  constraint testimonial_translations_headline_check
    check (headline is null or (char_length(headline) >= 1 and char_length(headline) <= 150)),
  constraint testimonial_translations_home_excerpt_check
    check (home_excerpt is null or (char_length(home_excerpt) >= 40 and char_length(home_excerpt) <= 900))
);

alter table testimonial_translations enable row level security;

revoke all on table testimonial_translations from anon, authenticated;
